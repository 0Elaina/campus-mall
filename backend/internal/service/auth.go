package service

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"
	"unicode/utf8"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/model"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
	"github.com/0Elaina/campus-mall/backend/internal/repo"
)

const revokedSessionRetention = 7 * 24 * time.Hour

// RegisterInput C 端账号注册入参。
type RegisterInput struct {
	Username string
	Password string
	Nickname string
}

// LoginInput 账号登录入参，通过 ExpectedAccountType 校验两端边界。
type LoginInput struct {
	Username            string
	Password            string
	ExpectedAccountType auth.AccountType
}

// TokenPair 双 JWT 令牌返回结构。
type TokenPair struct {
	AccessToken      string
	AccessExpiresAt  time.Time
	RefreshToken     string
	RefreshExpiresAt time.Time
}

// AuthResult 认证成功后的账号与令牌聚合结果。
type AuthResult struct {
	Account *model.UserAccount
	Tokens  TokenPair
}

// AuthService 封装账号注册、登录、会话刷新、登出与清理逻辑。
type AuthService struct {
	db       *gorm.DB
	accounts *repo.AccountRepo
	sessions *repo.SessionRepo
	tokens   *auth.TokenManager
}

func NewAuthService(db *gorm.DB, accounts *repo.AccountRepo, sessions *repo.SessionRepo, tokens *auth.TokenManager) *AuthService {
	return &AuthService{
		db:       db,
		accounts: accounts,
		sessions: sessions,
		tokens:   tokens,
	}
}

// Register 注册新的 C 端账号并签发初始双令牌。
func (s *AuthService) Register(ctx context.Context, in RegisterInput) (*AuthResult, error) {
	username := strings.TrimSpace(in.Username)
	if err := validateCredential("username", username, UsernameMinLen, UsernameMaxLen); err != nil {
		return nil, err
	}
	if err := validateCredential("password", in.Password, PasswordMinLen, PasswordMaxLen); err != nil {
		return nil, err
	}

	nickname := strx.DefaultIfBlank(in.Nickname, username)
	if utf8.RuneCountInString(nickname) > NicknameMaxLen {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "nickname",
			Message: fmt.Sprintf("不能超过 %d 个字符", NicknameMaxLen),
		})
	}

	passwordHash, err := auth.HashPassword(in.Password)
	if err != nil {
		return nil, err
	}

	account := &model.UserAccount{
		Username:     username,
		PasswordHash: passwordHash,
		Nickname:     nickname,
		AvatarPath:   "",
		AccountType:  auth.AccountTypeUser,
		Role:         auth.RoleUser,
		Status:       model.AccountStatusActive,
	}

	var result *AuthResult
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := s.accounts.WithTx(tx).Create(ctx, account); err != nil {
			if errors.Is(err, gorm.ErrDuplicatedKey) {
				return bizerr.New(USERNAME_ALREADY_EXISTS)
			}
			return fmt.Errorf("创建账号失败: %w", err)
		}

		issued, err := s.issueSession(ctx, s.sessions.WithTx(tx), account)
		if err != nil {
			return err
		}
		result = issued
		return nil
	})
	if err != nil {
		return nil, err
	}
	return result, nil
}

// Login 校验账号密码与目标端类型，成功后创建独立会话并签发双令牌。
func (s *AuthService) Login(ctx context.Context, in LoginInput) (*AuthResult, error) {
	username := strings.TrimSpace(in.Username)
	account, err := s.accounts.FindByUsername(ctx, username)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, bizerr.New(INVALID_CREDENTIALS)
		}
		return nil, fmt.Errorf("查询账号失败: %w", err)
	}

	if account.AccountType != in.ExpectedAccountType || !auth.VerifyPassword(account.PasswordHash, in.Password) {
		return nil, bizerr.New(INVALID_CREDENTIALS)
	}
	if !account.IsActive() {
		return nil, bizerr.New(ACCOUNT_DISABLED)
	}

	return s.issueSession(ctx, s.sessions, account)
}

// Refresh 校验刷新令牌并在数据库原地原子轮换 jti，签发新的双令牌。
func (s *AuthService) Refresh(ctx context.Context, refreshToken string) (*AuthResult, error) {
	info, err := s.tokens.ParseRefreshToken(refreshToken)
	if err != nil {
		return nil, bizerr.New(INVALID_REFRESH_TOKEN)
	}

	account, err := s.accounts.FindByID(ctx, info.UserID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, bizerr.New(INVALID_REFRESH_TOKEN)
		}
		return nil, fmt.Errorf("查询账号失败: %w", err)
	}
	if !account.IsActive() {
		return nil, bizerr.New(ACCOUNT_DISABLED)
	}

	newRefreshToken, newTokenID, newRefreshExpiresAt, err := s.tokens.GenerateRefreshToken(account.ID)
	if err != nil {
		return nil, err
	}

	rotated, err := s.sessions.Rotate(ctx, account.ID, info.TokenID, newTokenID, newRefreshExpiresAt, timex.NowUTC())
	if err != nil {
		return nil, fmt.Errorf("轮换会话失败: %w", err)
	}
	if !rotated {
		return nil, bizerr.New(INVALID_REFRESH_TOKEN)
	}

	accessToken, accessExpiresAt, err := s.tokens.GenerateAccessToken(auth.Principal{
		UserID:      account.ID,
		AccountType: account.AccountType,
		Role:        account.Role,
	})
	if err != nil {
		return nil, err
	}

	return &AuthResult{
		Account: account,
		Tokens: TokenPair{
			AccessToken:      accessToken,
			AccessExpiresAt:  accessExpiresAt,
			RefreshToken:     newRefreshToken,
			RefreshExpiresAt: newRefreshExpiresAt,
		},
	}, nil
}

// Logout 吊销给定刷新令牌对应的会话。
func (s *AuthService) Logout(ctx context.Context, refreshToken string) error {
	info, err := s.tokens.ParseRefreshToken(refreshToken)
	if err != nil {
		return bizerr.New(INVALID_REFRESH_TOKEN)
	}
	if err := s.sessions.Revoke(ctx, info.UserID, info.TokenID, timex.NowUTC()); err != nil {
		return fmt.Errorf("吊销会话失败: %w", err)
	}
	return nil
}

// CurrentAccount 根据认证主体 ID 读取当前账号最新信息并校验启用状态。
func (s *AuthService) CurrentAccount(ctx context.Context, accountID int64) (*model.UserAccount, error) {
	account, err := s.accounts.FindByID(ctx, accountID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, bizerr.New(apicode.UNAUTHORIZED)
		}
		return nil, fmt.Errorf("查询当前账号失败: %w", err)
	}
	if !account.IsActive() {
		return nil, bizerr.New(ACCOUNT_DISABLED)
	}
	return account, nil
}

// CleanupSessions 清理已过期或吊销超过保留期的历史会话。
func (s *AuthService) CleanupSessions(ctx context.Context) error {
	now := timex.NowUTC()
	deleted, err := s.sessions.DeleteExpiredOrRevoked(ctx, now, now.Add(-revokedSessionRetention))
	if err != nil {
		return fmt.Errorf("清理过期会话失败: %w", err)
	}
	if deleted > 0 {
		slog.InfoContext(ctx, "已清理历史会话记录", "deleted", deleted)
	}
	return nil
}

func (s *AuthService) issueSession(ctx context.Context, sessions *repo.SessionRepo, account *model.UserAccount) (*AuthResult, error) {
	accessToken, accessExpiresAt, err := s.tokens.GenerateAccessToken(auth.Principal{
		UserID:      account.ID,
		AccountType: account.AccountType,
		Role:        account.Role,
	})
	if err != nil {
		return nil, err
	}

	refreshToken, tokenID, refreshExpiresAt, err := s.tokens.GenerateRefreshToken(account.ID)
	if err != nil {
		return nil, err
	}

	session := &model.AuthSession{
		AccountID:      account.ID,
		RefreshTokenID: tokenID,
		ExpiresAt:      refreshExpiresAt,
	}
	if err := sessions.Create(ctx, session); err != nil {
		return nil, fmt.Errorf("创建会话失败: %w", err)
	}

	return &AuthResult{
		Account: account,
		Tokens: TokenPair{
			AccessToken:      accessToken,
			AccessExpiresAt:  accessExpiresAt,
			RefreshToken:     refreshToken,
			RefreshExpiresAt: refreshExpiresAt,
		},
	}, nil
}

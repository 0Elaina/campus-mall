package auth

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"
	"unicode/utf8"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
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
	ExpectedAccountType pkgauth.AccountType
}

// TokenPair 双 JWT 令牌返回结构。
type TokenPair struct {
	AccessToken      string
	AccessExpiresAt  time.Time
	RefreshToken     string
	RefreshExpiresAt time.Time
}

// Result 认证成功后的账号与令牌聚合结果。
type Result struct {
	Account     *account.UserAccount
	AuthMethods []pkgauth.AuthMethod
	Tokens      TokenPair
}

// Service 封装账号注册、登录、会话刷新、登出与清理逻辑。
type Service struct {
	db         *gorm.DB
	accounts   *account.Repo
	identities *account.IdentityRepo
	accountSvc *account.Service
	sessions   *SessionRepo
	tokens     *pkgauth.TokenManager
	oauth      *OAuthDependencies
}

func NewService(db *gorm.DB, accounts *account.Repo, identities *account.IdentityRepo, accountSvc *account.Service, sessions *SessionRepo, tokens *pkgauth.TokenManager, oauth *OAuthDependencies) *Service {
	return &Service{
		db:         db,
		accounts:   accounts,
		identities: identities,
		accountSvc: accountSvc,
		sessions:   sessions,
		tokens:     tokens,
		oauth:      oauth,
	}
}

// Register 注册新的 C 端账号并签发初始双令牌（建账号与建会话在同一事务内完成）。
func (s *Service) Register(ctx context.Context, in RegisterInput) (*Result, error) {
	username := strings.TrimSpace(in.Username)
	if err := account.ValidateCredential("username", username, account.UsernameMinLen, account.UsernameMaxLen); err != nil {
		return nil, err
	}
	if err := account.ValidateCredential("password", in.Password, account.PasswordMinLen, account.PasswordMaxLen); err != nil {
		return nil, err
	}

	nickname := strx.DefaultIfBlank(in.Nickname, username)
	if utf8.RuneCountInString(nickname) > account.NicknameMaxLen {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "nickname",
			Message: fmt.Sprintf("不能超过 %d 个字符", account.NicknameMaxLen),
		})
	}

	passwordHash, err := pkgauth.HashPassword(in.Password)
	if err != nil {
		return nil, err
	}

	acc := &account.UserAccount{
		Username:     username,
		PasswordHash: &passwordHash,
		Nickname:     nickname,
		AvatarPath:   "",
		AccountType:  pkgauth.AccountTypeUser,
		Role:         pkgauth.RoleUser,
		Status:       account.StatusActive,
	}

	var result *Result
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := s.accounts.WithTx(tx).Create(ctx, acc); err != nil {
			if errors.Is(err, gorm.ErrDuplicatedKey) {
				return bizerr.New(USERNAME_ALREADY_EXISTS)
			}
			return fmt.Errorf("创建账号失败: %w", err)
		}

		issued, err := s.issueSession(ctx, s.sessions.WithTx(tx), acc)
		if err != nil {
			return err
		}
		result = issued
		return nil
	})
	if err != nil {
		return nil, err
	}
	result.AuthMethods = []pkgauth.AuthMethod{pkgauth.AuthMethodPassword}
	return result, nil
}

// Login 校验账号密码与目标端类型，成功后创建独立会话并签发双令牌。
func (s *Service) Login(ctx context.Context, in LoginInput) (*Result, error) {
	username := strings.TrimSpace(in.Username)
	acc, err := s.accounts.FindByUsername(ctx, username)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, bizerr.New(INVALID_CREDENTIALS)
		}
		return nil, fmt.Errorf("查询账号失败: %w", err)
	}

	if acc.AccountType != in.ExpectedAccountType || !acc.HasPassword() || !pkgauth.VerifyPassword(*acc.PasswordHash, in.Password) {
		return nil, bizerr.New(INVALID_CREDENTIALS)
	}
	if !acc.IsActive() {
		return nil, bizerr.New(account.ACCOUNT_DISABLED)
	}

	verifiedHash := *acc.PasswordHash
	var result *Result
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		latest, err := s.accounts.WithTx(tx).FindByID(ctx, acc.ID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(INVALID_CREDENTIALS)
			}
			return fmt.Errorf("复查账号状态失败: %w", err)
		}
		if latest.AccountType != in.ExpectedAccountType || !latest.HasPassword() || *latest.PasswordHash != verifiedHash {
			return bizerr.New(INVALID_CREDENTIALS)
		}
		if !latest.IsActive() {
			return bizerr.New(account.ACCOUNT_DISABLED)
		}

		issued, err := s.issueSessionWithAuthMethods(ctx, tx, latest)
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

// Refresh 校验刷新令牌并在数据库原地原子轮换 jti，签发新的双令牌。
func (s *Service) Refresh(ctx context.Context, refreshToken string) (*Result, error) {
	info, err := s.tokens.ParseRefreshToken(refreshToken)
	if err != nil {
		return nil, bizerr.New(INVALID_REFRESH_TOKEN)
	}

	acc, err := s.accounts.FindByID(ctx, info.UserID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, bizerr.New(INVALID_REFRESH_TOKEN)
		}
		return nil, fmt.Errorf("查询账号失败: %w", err)
	}
	if !acc.IsActive() {
		return nil, bizerr.New(account.ACCOUNT_DISABLED)
	}

	methods, err := s.AuthMethods(ctx, acc)
	if err != nil {
		return nil, err
	}
	newRefreshToken, newTokenID, newRefreshExpiresAt, err := s.tokens.GenerateRefreshToken(acc.ID)
	if err != nil {
		return nil, err
	}
	accessToken, accessExpiresAt, err := s.tokens.GenerateAccessToken(pkgauth.Principal{
		UserID:      acc.ID,
		AccountType: acc.AccountType,
		Role:        acc.Role,
	})
	if err != nil {
		return nil, err
	}

	rotated, err := s.sessions.Rotate(ctx, acc.ID, info.TokenID, newTokenID, newRefreshExpiresAt, timex.NowUTC())
	if err != nil {
		return nil, fmt.Errorf("轮换会话失败: %w", err)
	}
	if !rotated {
		return nil, bizerr.New(INVALID_REFRESH_TOKEN)
	}
	return &Result{
		Account:     acc,
		AuthMethods: methods,
		Tokens: TokenPair{
			AccessToken:      accessToken,
			AccessExpiresAt:  accessExpiresAt,
			RefreshToken:     newRefreshToken,
			RefreshExpiresAt: newRefreshExpiresAt,
		},
	}, nil
}

// AuthMethods 读取账号最新的可用登录方式，供认证响应统一携带。
func (s *Service) AuthMethods(ctx context.Context, acc *account.UserAccount) ([]pkgauth.AuthMethod, error) {
	return s.accountSvc.AuthMethods(ctx, acc)
}

// Logout 吊销给定刷新令牌对应的会话。
func (s *Service) Logout(ctx context.Context, refreshToken string) error {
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
func (s *Service) CurrentAccount(ctx context.Context, accountID int64) (*account.UserAccount, error) {
	acc, err := s.accounts.FindByID(ctx, accountID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, bizerr.New(apicode.UNAUTHORIZED)
		}
		return nil, fmt.Errorf("查询当前账号失败: %w", err)
	}
	if !acc.IsActive() {
		return nil, bizerr.New(account.ACCOUNT_DISABLED)
	}
	return acc, nil
}

// CleanupSessions 清理已过期或吊销超过保留期的历史会话。
func (s *Service) CleanupSessions(ctx context.Context) error {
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

func (s *Service) issueSession(ctx context.Context, sessions *SessionRepo, acc *account.UserAccount) (*Result, error) {
	accessToken, accessExpiresAt, err := s.tokens.GenerateAccessToken(pkgauth.Principal{
		UserID:      acc.ID,
		AccountType: acc.AccountType,
		Role:        acc.Role,
	})
	if err != nil {
		return nil, err
	}

	refreshToken, tokenID, refreshExpiresAt, err := s.tokens.GenerateRefreshToken(acc.ID)
	if err != nil {
		return nil, err
	}

	session := &Session{
		AccountID:      acc.ID,
		RefreshTokenID: tokenID,
		ExpiresAt:      refreshExpiresAt,
	}
	if err := sessions.Create(ctx, session); err != nil {
		return nil, fmt.Errorf("创建会话失败: %w", err)
	}

	return &Result{
		Account: acc,
		Tokens: TokenPair{
			AccessToken:      accessToken,
			AccessExpiresAt:  accessExpiresAt,
			RefreshToken:     refreshToken,
			RefreshExpiresAt: refreshExpiresAt,
		},
	}, nil
}

// issueSessionWithAuthMethods 在调用方事务内查询账号登录方式并创建会话，避免会话提交后装配失败。
func (s *Service) issueSessionWithAuthMethods(ctx context.Context, tx *gorm.DB, acc *account.UserAccount) (*Result, error) {
	identities, err := s.identities.WithTx(tx).ListByAccountID(ctx, acc.ID)
	if err != nil {
		return nil, fmt.Errorf("查询账号登录方式失败: %w", err)
	}
	issued, err := s.issueSession(ctx, s.sessions.WithTx(tx), acc)
	if err != nil {
		return nil, err
	}
	issued.AuthMethods = account.ResolveAuthMethods(acc, identities)
	return issued, nil
}

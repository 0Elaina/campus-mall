package service

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"mime/multipart"
	"strings"
	"unicode/utf8"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/model"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/filestore"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
	"github.com/0Elaina/campus-mall/backend/internal/repo"
)

const avatarUploadCategory = "avatars"

// AccountService 封装账号个人自助操作与账号管控逻辑。
type AccountService struct {
	db       *gorm.DB
	accounts *repo.AccountRepo
	sessions *repo.SessionRepo
	store    *filestore.LocalStore
}

func NewAccountService(
	db *gorm.DB,
	accounts *repo.AccountRepo,
	sessions *repo.SessionRepo,
	store *filestore.LocalStore,
) *AccountService {
	return &AccountService{
		db:       db,
		accounts: accounts,
		sessions: sessions,
		store:    store,
	}
}

// UpdateProfile 更新当前已认证账号的显示昵称。
func (s *AccountService) UpdateProfile(ctx context.Context, accountID int64, nickname string) (*model.UserAccount, error) {
	trimmed := strings.TrimSpace(nickname)
	if trimmed == "" {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "nickname",
			Message: "不能为空",
		})
	}
	if utf8.RuneCountInString(trimmed) > NicknameMaxLen {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "nickname",
			Message: fmt.Sprintf("不能超过 %d 个字符", NicknameMaxLen),
		})
	}

	account, err := s.loadActiveAccount(ctx, accountID)
	if err != nil {
		return nil, err
	}

	if err := s.accounts.UpdateNickname(ctx, account.ID, trimmed); err != nil {
		return nil, fmt.Errorf("更新账号昵称失败: %w", err)
	}
	account.Nickname = trimmed
	return account, nil
}

// UpdateAvatar 上传并更换账号头像（大小上限沿用 upload.max_size_mb 配置），相对路径落库并清理旧图。
func (s *AccountService) UpdateAvatar(ctx context.Context, accountID int64, fh *multipart.FileHeader) (*model.UserAccount, error) {
	account, err := s.loadActiveAccount(ctx, accountID)
	if err != nil {
		return nil, err
	}
	oldAvatarPath := account.AvatarPath

	saved, err := s.store.Save(avatarUploadCategory, fh, filestore.ImageRule(0))
	if err != nil {
		return nil, err
	}

	if err := s.accounts.UpdateAvatarPath(ctx, account.ID, saved.URL); err != nil {
		if delErr := s.store.Delete(saved.URL); delErr != nil {
			slog.WarnContext(ctx, "清理失败头像文件异常", "path", saved.URL, "error", delErr)
		}
		return nil, fmt.Errorf("更新头像路径失败: %w", err)
	}

	if oldAvatarPath != "" && oldAvatarPath != saved.URL {
		if delErr := s.store.Delete(oldAvatarPath); delErr != nil {
			slog.WarnContext(ctx, "清理旧头像文件失败", "path", oldAvatarPath, "error", delErr)
		}
	}

	account.AvatarPath = saved.URL
	return account, nil
}

// ChangePassword 校验原密码后更新密码，并在同一事务内吊销该账号全部会话。
func (s *AccountService) ChangePassword(ctx context.Context, accountID int64, oldPassword, newPassword string) error {
	if err := validateCredential("new_password", newPassword, PasswordMinLen, PasswordMaxLen); err != nil {
		return err
	}

	account, err := s.loadActiveAccount(ctx, accountID)
	if err != nil {
		return err
	}

	if !auth.VerifyPassword(account.PasswordHash, oldPassword) {
		return bizerr.New(INVALID_OLD_PASSWORD)
	}
	if oldPassword == newPassword {
		return bizerr.New(PASSWORD_UNCHANGED)
	}

	passwordHash, err := auth.HashPassword(newPassword)
	if err != nil {
		return err
	}

	now := timex.NowUTC()
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := s.accounts.WithTx(tx).UpdatePasswordHash(ctx, account.ID, passwordHash); err != nil {
			return fmt.Errorf("更新账号密码失败: %w", err)
		}
		if err := s.sessions.WithTx(tx).RevokeByAccountIDs(ctx, []int64{account.ID}, now); err != nil {
			return fmt.Errorf("吊销账号会话失败: %w", err)
		}
		return nil
	})
}

func (s *AccountService) loadActiveAccount(ctx context.Context, accountID int64) (*model.UserAccount, error) {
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

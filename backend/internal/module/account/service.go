package account

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"mime/multipart"
	"strings"
	"time"
	"unicode/utf8"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/filestore"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

const avatarUploadCategory = "avatars"

// SessionRevoker 定义同事务批量吊销账号会话的协作接口，由认证模块实现以保持单向依赖。
type SessionRevoker interface {
	RevokeByAccountIDsTx(ctx context.Context, tx *gorm.DB, accountIDs []int64, now time.Time) error
}

// Service 封装账号个人自助操作与账号管控逻辑。
type Service struct {
	db         *gorm.DB
	repo       *Repo
	identities *IdentityRepo
	sessions   SessionRevoker
	store      *filestore.LocalStore
	oauth      OAuthProviderAvailability
}

func NewService(db *gorm.DB, repo *Repo, identities *IdentityRepo, sessions SessionRevoker, store *filestore.LocalStore, oauth OAuthProviderAvailability) *Service {
	return &Service{
		db:         db,
		repo:       repo,
		identities: identities,
		sessions:   sessions,
		store:      store,
		oauth:      oauth,
	}
}

// UpdateProfile 更新当前已认证账号的显示昵称。
func (s *Service) UpdateProfile(ctx context.Context, accountID int64, nickname string) (*UserAccount, error) {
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

	if err := s.repo.UpdateNickname(ctx, account.ID, trimmed); err != nil {
		return nil, fmt.Errorf("更新账号昵称失败: %w", err)
	}
	account.Nickname = trimmed
	return account, nil
}

// AvatarMaxSize 返回头像单文件最大字节上限，供 HTTP 层提前限制请求体总大小。
func (s *Service) AvatarMaxSize() int64 {
	return s.store.MaxSize()
}

// UpdateAvatar 上传并更换账号头像（大小上限沿用 upload.max_size_mb 配置），相对路径落库并清理旧图。
func (s *Service) UpdateAvatar(ctx context.Context, accountID int64, fh *multipart.FileHeader) (*UserAccount, error) {
	// 落盘前先做轻量状态检查，避免已禁用账号白写磁盘。
	if _, err := s.loadActiveAccount(ctx, accountID); err != nil {
		return nil, err
	}

	saved, err := s.store.Save(avatarUploadCategory, fh, filestore.ImageRule(0))
	if err != nil {
		return nil, err
	}

	var (
		updated       *UserAccount
		oldAvatarPath string
	)
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txRepo := s.repo.WithTx(tx)
		acc, err := loadActiveAccountFromRepo(ctx, txRepo, accountID)
		if err != nil {
			return err
		}
		oldAvatarPath = acc.AvatarPath

		if err := txRepo.UpdateAvatarPath(ctx, acc.ID, saved.URL); err != nil {
			return fmt.Errorf("更新头像路径失败: %w", err)
		}
		acc.AvatarPath = saved.URL
		updated = acc
		return nil
	})
	if err != nil {
		if delErr := s.store.Delete(saved.URL); delErr != nil {
			slog.WarnContext(ctx, "清理失败头像文件异常", "path", saved.URL, "error", delErr)
		}
		return nil, err
	}

	if oldAvatarPath != "" && oldAvatarPath != saved.URL {
		if delErr := s.store.Delete(oldAvatarPath); delErr != nil {
			slog.WarnContext(ctx, "清理旧头像文件失败", "path", oldAvatarPath, "error", delErr)
		}
	}

	return updated, nil
}

// ChangePassword 校验原密码后条件更新密码，并在同一事务内吊销该账号全部会话。
func (s *Service) ChangePassword(ctx context.Context, accountID int64, oldPassword, newPassword string) error {
	if err := ValidateCredential("new_password", newPassword, PasswordMinLen, PasswordMaxLen); err != nil {
		return err
	}

	account, err := s.loadActiveAccount(ctx, accountID)
	if err != nil {
		return err
	}

	if !account.HasPassword() {
		return bizerr.New(PASSWORD_NOT_CONFIGURED)
	}
	if !pkgauth.VerifyPassword(*account.PasswordHash, oldPassword) {
		return bizerr.New(INVALID_OLD_PASSWORD)
	}
	if oldPassword == newPassword {
		return bizerr.New(PASSWORD_UNCHANGED)
	}

	passwordHash, err := pkgauth.HashPassword(newPassword)
	if err != nil {
		return err
	}

	oldPasswordHash := *account.PasswordHash
	now := timex.NowUTC()
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txRepo := s.repo.WithTx(tx)
		updated, err := txRepo.UpdatePasswordHashIfMatch(ctx, account.ID, oldPasswordHash, passwordHash)
		if err != nil {
			return fmt.Errorf("更新账号密码失败: %w", err)
		}
		if !updated {
			if _, err := loadActiveAccountFromRepo(ctx, txRepo, account.ID); err != nil {
				return err
			}
			return bizerr.New(INVALID_OLD_PASSWORD)
		}
		if err := s.sessions.RevokeByAccountIDsTx(ctx, tx, []int64{account.ID}, now); err != nil {
			return fmt.Errorf("吊销账号会话失败: %w", err)
		}
		return nil
	})
}

func (s *Service) loadActiveAccount(ctx context.Context, accountID int64) (*UserAccount, error) {
	return loadActiveAccountFromRepo(ctx, s.repo, accountID)
}

func loadActiveAccountFromRepo(ctx context.Context, r *Repo, accountID int64) (*UserAccount, error) {
	account, err := r.FindByID(ctx, accountID)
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

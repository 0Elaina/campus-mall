package auth

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"unicode/utf8"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/config"
	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

// EnsureSeedAccount 在数据库尚无指定端账号时幂等创建初始引导账号。
func (s *Service) EnsureSeedAccount(ctx context.Context, cfg config.SeedConfig, accountType pkgauth.AccountType, role pkgauth.Role) error {
	username := strings.TrimSpace(cfg.Username)
	password := cfg.Password
	if username == "" && password == "" {
		return nil
	}

	exists, err := s.accounts.ExistsByAccountType(ctx, accountType)
	if err != nil {
		return fmt.Errorf("检查初始账号失败: %w", err)
	}
	if exists {
		return nil
	}

	if err := account.ValidateCredential("seed.username", username, account.UsernameMinLen, account.UsernameMaxLen); err != nil {
		return fmt.Errorf("初始账号用户名不合法: %w", err)
	}
	if err := account.ValidateCredential("seed.password", password, account.PasswordMinLen, account.PasswordMaxLen); err != nil {
		return fmt.Errorf("初始账号密码不合法: %w", err)
	}

	nickname := strx.DefaultIfBlank(cfg.Nickname, username)
	if utf8.RuneCountInString(nickname) > account.NicknameMaxLen {
		return fmt.Errorf("初始账号昵称长度不能超过 %d 个字符", account.NicknameMaxLen)
	}

	passwordHash, err := pkgauth.HashPassword(password)
	if err != nil {
		return err
	}

	acc := &account.UserAccount{
		Username:     username,
		PasswordHash: &passwordHash,
		Nickname:     nickname,
		AvatarPath:   "",
		AccountType:  accountType,
		Role:         role,
		Status:       account.StatusActive,
	}
	if err := s.accounts.Create(ctx, acc); err != nil {
		if errors.Is(err, gorm.ErrDuplicatedKey) {
			return fmt.Errorf("初始账号用户名 %q 已被占用, 请修改 seed.username 后重试", acc.Username)
		}
		return fmt.Errorf("创建初始账号失败: %w", err)
	}

	slog.Info("已初始化默认引导账号", "username", acc.Username, "account_type", acc.AccountType)
	return nil
}

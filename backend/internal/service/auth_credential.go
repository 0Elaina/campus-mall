package service

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"unicode/utf8"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/config"
	"github.com/0Elaina/campus-mall/backend/internal/model"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

const (
	UsernameMinLen = 4
	UsernameMaxLen = 32
	PasswordMinLen = 6
	PasswordMaxLen = 64
	NicknameMaxLen = 32
)

// EnsureSeedAccount 在数据库尚无指定端账号时幂等创建初始引导账号。
func (s *AuthService) EnsureSeedAccount(ctx context.Context, cfg config.SeedConfig, accountType auth.AccountType, role auth.Role) error {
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

	if err := validateCredential("seed.username", username, UsernameMinLen, UsernameMaxLen); err != nil {
		return fmt.Errorf("初始账号用户名不合法: %w", err)
	}
	if err := validateCredential("seed.password", password, PasswordMinLen, PasswordMaxLen); err != nil {
		return fmt.Errorf("初始账号密码不合法: %w", err)
	}

	nickname := strx.DefaultIfBlank(cfg.Nickname, username)
	if utf8.RuneCountInString(nickname) > NicknameMaxLen {
		return fmt.Errorf("初始账号昵称长度不能超过 %d 个字符", NicknameMaxLen)
	}

	passwordHash, err := auth.HashPassword(password)
	if err != nil {
		return err
	}

	account := &model.UserAccount{
		Username:     username,
		PasswordHash: passwordHash,
		Nickname:     nickname,
		AvatarPath:   "",
		AccountType:  accountType,
		Role:         role,
		Status:       model.AccountStatusActive,
	}
	if err := s.accounts.Create(ctx, account); err != nil {
		if errors.Is(err, gorm.ErrDuplicatedKey) {
			return fmt.Errorf("初始账号用户名 %q 已被占用, 请修改 seed.username 后重试", account.Username)
		}
		return fmt.Errorf("创建初始账号失败: %w", err)
	}

	slog.Info("已初始化默认引导账号", "username", account.Username, "account_type", account.AccountType)
	return nil
}

// validateCredential 校验用户名或密码的长度与字符集，仅允许英文字母、数字及常见可见 ASCII 符号。
func validateCredential(field, value string, minLen, maxLen int) error {
	if len(value) < minLen || len(value) > maxLen {
		return bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   field,
			Message: fmt.Sprintf("长度必须在 %d 到 %d 个字符之间", minLen, maxLen),
		})
	}
	for i := 0; i < len(value); i++ {
		c := value[i]
		if c < 0x21 || c > 0x7e {
			return bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   field,
				Message: "仅允许英文字母、数字及常见符号",
			})
		}
	}
	return nil
}

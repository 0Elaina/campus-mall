package service

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/model"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/idparse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
	"github.com/0Elaina/campus-mall/backend/internal/repo"
)

const accountStatusBatchLimit = 50

// ListAccountsInput 账号分页筛选入参。
type ListAccountsInput struct {
	AccountType auth.AccountType
	Keyword     string
	Status      string
	Page        pagination.Query
}

// BatchUpdateStatusInput 批量启停账号状态入参。
type BatchUpdateStatusInput struct {
	AccountType auth.AccountType
	IDs         []string
	Status      string
}

// ResetPasswordInput 重置目标账号密码入参。
type ResetPasswordInput struct {
	AccountType auth.AccountType
	AccountID   int64
	NewPassword string
}

// ListAccounts 按端类型分页筛选账号列表。
func (s *AccountService) ListAccounts(ctx context.Context, in ListAccountsInput) (pagination.Result[model.UserAccount], error) {
	status, err := parseAccountStatus(in.Status, false)
	if err != nil {
		return pagination.Result[model.UserAccount]{}, err
	}

	items, total, err := s.accounts.List(ctx, repo.AccountListFilter{
		AccountType: in.AccountType,
		Keyword:     in.Keyword,
		Status:      status,
		Page:        in.Page,
	})
	if err != nil {
		return pagination.Result[model.UserAccount]{}, fmt.Errorf("查询账号列表失败: %w", err)
	}
	return pagination.NewResult(items, total, in.Page), nil
}

// BatchUpdateStatus 批量更新指定端类型账号的状态；禁用时同事务批量吊销全部有效会话。
func (s *AccountService) BatchUpdateStatus(ctx context.Context, in BatchUpdateStatusInput) (int64, error) {
	ids, err := idparse.ParseSlice(in.IDs, accountStatusBatchLimit)
	if err != nil {
		return 0, err
	}

	status, err := parseAccountStatus(in.Status, true)
	if err != nil {
		return 0, err
	}

	var updated int64
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txAccounts := s.accounts.WithTx(tx)
		foundIDs, err := txAccounts.FindIDsByAccountType(ctx, ids, in.AccountType)
		if err != nil {
			return fmt.Errorf("校验目标账号失败: %w", err)
		}
		if len(foundIDs) != len(ids) {
			return bizerr.New(ACCOUNT_NOT_FOUND)
		}

		affected, err := txAccounts.BatchUpdateStatus(ctx, foundIDs, in.AccountType, status)
		if err != nil {
			return fmt.Errorf("批量更新账号状态失败: %w", err)
		}
		updated = affected

		if status == model.AccountStatusDisabled {
			if err := s.sessions.WithTx(tx).RevokeByAccountIDs(ctx, foundIDs, timex.NowUTC()); err != nil {
				return fmt.Errorf("批量吊销账号会话失败: %w", err)
			}
		}
		return nil
	})
	if err != nil {
		return 0, err
	}
	return updated, nil
}

// ResetPassword 重置指定端类型账号的密码，并同事务吊销其全部有效会话。
func (s *AccountService) ResetPassword(ctx context.Context, in ResetPasswordInput) error {
	if err := validateCredential("new_password", in.NewPassword, PasswordMinLen, PasswordMaxLen); err != nil {
		return err
	}

	passwordHash, err := auth.HashPassword(in.NewPassword)
	if err != nil {
		return err
	}

	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txAccounts := s.accounts.WithTx(tx)
		account, err := txAccounts.FindByID(ctx, in.AccountID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(ACCOUNT_NOT_FOUND)
			}
			return fmt.Errorf("查询目标账号失败: %w", err)
		}
		if account.AccountType != in.AccountType {
			return bizerr.New(ACCOUNT_NOT_FOUND)
		}

		if err := txAccounts.UpdatePasswordHash(ctx, account.ID, passwordHash); err != nil {
			return fmt.Errorf("重置账号密码失败: %w", err)
		}
		if err := s.sessions.WithTx(tx).RevokeByAccountIDs(ctx, []int64{account.ID}, timex.NowUTC()); err != nil {
			return fmt.Errorf("吊销账号会话失败: %w", err)
		}
		return nil
	})
}

func parseAccountStatus(raw string, required bool) (model.AccountStatus, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		if required {
			return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   "status",
				Message: "不能为空",
			})
		}
		return "", nil
	}

	status := model.AccountStatus(trimmed)
	if status != model.AccountStatusActive && status != model.AccountStatusDisabled {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "status",
			Message: "必须是以下取值之一: ACTIVE DISABLED",
		})
	}
	return status, nil
}

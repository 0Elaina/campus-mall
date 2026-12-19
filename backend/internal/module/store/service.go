package store

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"unicode/utf8"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
)

const (
	storeNameMaxLen     = 64
	businessHoursMaxLen = 64
	pickupAddressMaxLen = 120
	contactPhoneMaxLen  = 32
	storeNoticeMaxLen   = 300
)

type UpdateInput struct {
	Name          string
	Status        string
	BusinessHours string
	PickupAddress string
	ContactPhone  string
	Notice        string
}

// Service 封装店铺基础信息与置顶公告的查询、更新及下单营业状态校验逻辑。
type Service struct {
	db   *gorm.DB
	repo *Repo
}

func NewService(db *gorm.DB, repo *Repo) *Service {
	return &Service{db: db, repo: repo}
}

func (s *Service) Get(ctx context.Context) (*Settings, error) {
	settings, err := s.repo.Get(ctx)
	if err != nil {
		return nil, fmt.Errorf("查询店铺信息失败: %w", err)
	}
	return settings, nil
}

// EnsureOpenTx 在调用方事务内校验店铺当前处于营业状态，供下单事务复用。
func (s *Service) EnsureOpenTx(ctx context.Context, tx *gorm.DB) error {
	if tx == nil {
		return errors.New("数据库事务连接不能为空")
	}
	settings, err := s.repo.WithTx(tx).Get(ctx)
	if err != nil {
		return fmt.Errorf("查询店铺营业状态失败: %w", err)
	}
	if !settings.IsOpen() {
		return bizerr.New(STORE_CLOSED)
	}
	return nil
}

func (s *Service) Update(ctx context.Context, in UpdateInput) (*Settings, error) {
	name, err := validateText("name", in.Name, true, storeNameMaxLen)
	if err != nil {
		return nil, err
	}
	status, err := parseStatus(in.Status)
	if err != nil {
		return nil, err
	}
	businessHours, err := validateText("business_hours", in.BusinessHours, false, businessHoursMaxLen)
	if err != nil {
		return nil, err
	}
	pickupAddress, err := validateText("pickup_address", in.PickupAddress, false, pickupAddressMaxLen)
	if err != nil {
		return nil, err
	}
	contactPhone, err := validateText("contact_phone", in.ContactPhone, false, contactPhoneMaxLen)
	if err != nil {
		return nil, err
	}
	notice, err := validateText("notice", in.Notice, false, storeNoticeMaxLen)
	if err != nil {
		return nil, err
	}

	var updated *Settings
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txRepo := s.repo.WithTx(tx)
		settings, err := txRepo.Get(ctx)
		if err != nil {
			return fmt.Errorf("查询店铺信息失败: %w", err)
		}

		settings.Name = name
		settings.Status = status
		settings.BusinessHours = businessHours
		settings.PickupAddress = pickupAddress
		settings.ContactPhone = contactPhone
		settings.Notice = notice

		if err := txRepo.Update(ctx, settings); err != nil {
			return fmt.Errorf("更新店铺信息失败: %w", err)
		}
		updated = settings
		return nil
	})
	if err != nil {
		return nil, err
	}
	return updated, nil
}

func parseStatus(raw string) (Status, error) {
	s := Status(strings.TrimSpace(raw))
	if s != StatusOpen && s != StatusClosed {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "status",
			Message: "必须是以下取值之一: OPEN CLOSED",
		})
	}
	return s, nil
}

func validateText(field, raw string, required bool, maxLen int) (string, error) {
	val := strings.TrimSpace(raw)
	if required && val == "" {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   field,
			Message: "不能为空",
		})
	}
	if utf8.RuneCountInString(val) > maxLen {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   field,
			Message: fmt.Sprintf("长度不能超过 %d 个字符", maxLen),
		})
	}
	return val, nil
}

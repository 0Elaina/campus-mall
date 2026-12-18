package address

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"unicode/utf8"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
)

const (
	MaxAddresses        = 10
	RecipientNameMaxLen = 32
	BuildingMaxLen      = 64
	RoomMaxLen          = 32
)

var phoneRegex = regexp.MustCompile(`^1[3-9]\d{9}$`)

type SaveInput struct {
	RecipientName string
	Phone         string
	Building      string
	Room          string
	IsDefault     *bool
}

// Service 封装 C 端校园收货地址簿管理与订单地址读取能力。
type Service struct {
	db       *gorm.DB
	repo     *Repo
	accounts *account.Repo
}

func NewService(db *gorm.DB, repo *Repo, accounts *account.Repo) *Service {
	return &Service{
		db:       db,
		repo:     repo,
		accounts: accounts,
	}
}

// List 查询当前用户全部地址（默认地址置顶）。
func (s *Service) List(ctx context.Context, accountID int64) ([]Address, error) {
	if err := ensureActiveCustomer(ctx, s.accounts, accountID); err != nil {
		return nil, err
	}
	items, err := s.repo.ListByAccount(ctx, accountID)
	if err != nil {
		return nil, fmt.Errorf("查询收货地址失败: %w", err)
	}
	return items, nil
}

// GetOwnedForOrderTx 在调用方事务内校验并读取归属于当前用户的地址，供下单快照使用。
func (s *Service) GetOwnedForOrderTx(ctx context.Context, tx *gorm.DB, accountID, addressID int64) (*Address, error) {
	if tx == nil {
		return nil, errors.New("数据库事务连接不能为空")
	}
	addr, err := s.repo.WithTx(tx).FindByAccountAndID(ctx, accountID, addressID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, bizerr.New(ADDRESS_NOT_FOUND)
		}
		return nil, fmt.Errorf("查询收货地址失败: %w", err)
	}
	return addr, nil
}

// Create 新增收货地址，首条自动设为默认，勾选默认时同事务清除旧默认。
func (s *Service) Create(ctx context.Context, accountID int64, in SaveInput) (*Address, error) {
	clean, err := validateSaveInput(in)
	if err != nil {
		return nil, err
	}

	var created *Address
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := ensureActiveCustomer(ctx, s.accounts.WithTx(tx), accountID); err != nil {
			return err
		}

		txRepo := s.repo.WithTx(tx)
		count, err := txRepo.CountByAccount(ctx, accountID)
		if err != nil {
			return fmt.Errorf("统计收货地址数量失败: %w", err)
		}
		if count >= MaxAddresses {
			return bizerr.New(ADDRESS_LIMIT_EXCEEDED)
		}

		isDefault := (clean.IsDefault != nil && *clean.IsDefault) || count == 0
		if isDefault && count > 0 {
			if err := txRepo.ClearDefault(ctx, accountID); err != nil {
				return fmt.Errorf("重置默认地址失败: %w", err)
			}
		}

		addr := &Address{
			AccountID:     accountID,
			RecipientName: clean.RecipientName,
			Phone:         clean.Phone,
			Building:      clean.Building,
			Room:          clean.Room,
			IsDefault:     isDefault,
		}
		if err := txRepo.Create(ctx, addr); err != nil {
			return fmt.Errorf("创建收货地址失败: %w", err)
		}
		created = addr
		return nil
	})
	if err != nil {
		return nil, err
	}
	return created, nil
}

// Update 编辑收货地址，维护默认地址互斥与非空地址簿必有默认约束。
func (s *Service) Update(ctx context.Context, accountID, id int64, in SaveInput) (*Address, error) {
	clean, err := validateSaveInput(in)
	if err != nil {
		return nil, err
	}

	var updated *Address
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := ensureActiveCustomer(ctx, s.accounts.WithTx(tx), accountID); err != nil {
			return err
		}

		txRepo := s.repo.WithTx(tx)
		addr, err := txRepo.FindByAccountAndID(ctx, accountID, id)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(ADDRESS_NOT_FOUND)
			}
			return fmt.Errorf("查询收货地址失败: %w", err)
		}

		var promoteOther *Address
		if clean.IsDefault != nil {
			wantDefault := *clean.IsDefault
			switch {
			case wantDefault && !addr.IsDefault:
				if err := txRepo.ClearDefault(ctx, accountID); err != nil {
					return fmt.Errorf("重置默认地址失败: %w", err)
				}
				addr.IsDefault = true
			case !wantDefault && addr.IsDefault:
				other, err := txRepo.FindLatestOther(ctx, accountID, addr.ID)
				if err == nil {
					addr.IsDefault = false
					promoteOther = other
				} else if !errors.Is(err, gorm.ErrRecordNotFound) {
					return fmt.Errorf("查询顺延默认地址失败: %w", err)
				}
			}
		}

		addr.RecipientName = clean.RecipientName
		addr.Phone = clean.Phone
		addr.Building = clean.Building
		addr.Room = clean.Room
		if err := txRepo.Update(ctx, addr); err != nil {
			return fmt.Errorf("更新收货地址失败: %w", err)
		}

		if promoteOther != nil {
			if err := txRepo.SetDefault(ctx, promoteOther, true); err != nil {
				return fmt.Errorf("顺延默认地址失败: %w", err)
			}
		}

		updated = addr
		return nil
	})
	if err != nil {
		return nil, err
	}
	return updated, nil
}

// SetDefault 将指定地址设为当前用户的唯一默认地址。
func (s *Service) SetDefault(ctx context.Context, accountID, id int64) (*Address, error) {
	var updated *Address
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := ensureActiveCustomer(ctx, s.accounts.WithTx(tx), accountID); err != nil {
			return err
		}

		txRepo := s.repo.WithTx(tx)
		addr, err := txRepo.FindByAccountAndID(ctx, accountID, id)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(ADDRESS_NOT_FOUND)
			}
			return fmt.Errorf("查询收货地址失败: %w", err)
		}

		if !addr.IsDefault {
			if err := txRepo.ClearDefault(ctx, accountID); err != nil {
				return fmt.Errorf("重置默认地址失败: %w", err)
			}
			if err := txRepo.SetDefault(ctx, addr, true); err != nil {
				return fmt.Errorf("设置默认地址失败: %w", err)
			}
		}
		updated = addr
		return nil
	})
	if err != nil {
		return nil, err
	}
	return updated, nil
}

// Delete 物理删除指定收货地址；若删除默认地址且仍有其他地址，则顺延最新一条为默认。
func (s *Service) Delete(ctx context.Context, accountID, id int64) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := ensureActiveCustomer(ctx, s.accounts.WithTx(tx), accountID); err != nil {
			return err
		}

		txRepo := s.repo.WithTx(tx)
		addr, err := txRepo.FindByAccountAndID(ctx, accountID, id)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(ADDRESS_NOT_FOUND)
			}
			return fmt.Errorf("查询收货地址失败: %w", err)
		}

		deleted, err := txRepo.Delete(ctx, accountID, id)
		if err != nil {
			return fmt.Errorf("删除收货地址失败: %w", err)
		}
		if !deleted {
			return bizerr.New(ADDRESS_NOT_FOUND)
		}

		if addr.IsDefault {
			other, err := txRepo.FindLatestOther(ctx, accountID, addr.ID)
			if err == nil {
				if err := txRepo.SetDefault(ctx, other, true); err != nil {
					return fmt.Errorf("顺延默认地址失败: %w", err)
				}
			} else if !errors.Is(err, gorm.ErrRecordNotFound) {
				return fmt.Errorf("查询顺延默认地址失败: %w", err)
			}
		}
		return nil
	})
}

func validateSaveInput(in SaveInput) (SaveInput, error) {
	recipientName, err := validateRequiredText("recipient_name", in.RecipientName, RecipientNameMaxLen)
	if err != nil {
		return SaveInput{}, err
	}

	phone := strings.TrimSpace(in.Phone)
	if !phoneRegex.MatchString(phone) {
		return SaveInput{}, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "phone",
			Message: "请输入有效的 11 位手机号码",
		})
	}

	building, err := validateRequiredText("building", in.Building, BuildingMaxLen)
	if err != nil {
		return SaveInput{}, err
	}

	room, err := validateRequiredText("room", in.Room, RoomMaxLen)
	if err != nil {
		return SaveInput{}, err
	}

	return SaveInput{
		RecipientName: recipientName,
		Phone:         phone,
		Building:      building,
		Room:          room,
		IsDefault:     in.IsDefault,
	}, nil
}

func validateRequiredText(field, raw string, maxLen int) (string, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   field,
			Message: "不能为空",
		})
	}
	if utf8.RuneCountInString(trimmed) > maxLen {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   field,
			Message: fmt.Sprintf("不能超过 %d 个字符", maxLen),
		})
	}
	return trimmed, nil
}

func ensureActiveCustomer(ctx context.Context, accounts *account.Repo, accountID int64) error {
	acc, err := accounts.FindByID(ctx, accountID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return bizerr.New(account.ACCOUNT_NOT_FOUND)
		}
		return fmt.Errorf("查询账号失败: %w", err)
	}
	if acc.AccountType != pkgauth.AccountTypeUser {
		return bizerr.New(account.ACCOUNT_NOT_FOUND)
	}
	if !acc.IsActive() {
		return bizerr.New(account.ACCOUNT_DISABLED)
	}
	return nil
}

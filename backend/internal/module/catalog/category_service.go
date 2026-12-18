package catalog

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

const CategoryNameMaxLen = 32

type CreateCategoryInput struct {
	Name      string
	SortOrder int
	Status    string
}

type UpdateCategoryInput struct {
	ID        int64
	Name      string
	SortOrder int
	Status    string
}

// CategoryService 封装商品分类查询与维护逻辑。
type CategoryService struct {
	db   *gorm.DB
	repo *CategoryRepo
}

func NewCategoryService(db *gorm.DB, repo *CategoryRepo) *CategoryService {
	return &CategoryService{db: db, repo: repo}
}

func (s *CategoryService) List(ctx context.Context, onlyActive bool) ([]Category, error) {
	items, err := s.repo.List(ctx, onlyActive)
	if err != nil {
		return nil, fmt.Errorf("查询商品分类失败: %w", err)
	}
	return items, nil
}

func (s *CategoryService) Create(ctx context.Context, in CreateCategoryInput) (*Category, error) {
	name, err := validateCategoryName(in.Name)
	if err != nil {
		return nil, err
	}
	status, err := parseCategoryStatus(in.Status, CategoryStatusActive)
	if err != nil {
		return nil, err
	}

	cat := &Category{
		Name:      name,
		SortOrder: in.SortOrder,
		Status:    status,
	}
	if err := s.repo.Create(ctx, cat); err != nil {
		if errors.Is(err, gorm.ErrDuplicatedKey) {
			return nil, bizerr.New(CATEGORY_NAME_EXISTS)
		}
		return nil, fmt.Errorf("创建商品分类失败: %w", err)
	}
	return cat, nil
}

func (s *CategoryService) Update(ctx context.Context, in UpdateCategoryInput) (*Category, error) {
	name, err := validateCategoryName(in.Name)
	if err != nil {
		return nil, err
	}

	var updated *Category
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txRepo := s.repo.WithTx(tx)
		cat, err := txRepo.FindByID(ctx, in.ID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(CATEGORY_NOT_FOUND)
			}
			return fmt.Errorf("查询商品分类失败: %w", err)
		}

		status, err := parseCategoryStatus(in.Status, cat.Status)
		if err != nil {
			return err
		}

		cat.Name = name
		cat.SortOrder = in.SortOrder
		cat.Status = status
		ok, err := txRepo.Update(ctx, cat)
		if err != nil {
			if errors.Is(err, gorm.ErrDuplicatedKey) {
				return bizerr.New(CATEGORY_NAME_EXISTS)
			}
			return fmt.Errorf("更新商品分类失败: %w", err)
		}
		if !ok {
			return bizerr.New(CATEGORY_NOT_FOUND)
		}
		updated = cat
		return nil
	})
	if err != nil {
		return nil, err
	}
	return updated, nil
}

// Delete 仅在分类下不存在任何商品时允许删除。
func (s *CategoryService) Delete(ctx context.Context, id int64) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txRepo := s.repo.WithTx(tx)
		if _, err := txRepo.FindByID(ctx, id); err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(CATEGORY_NOT_FOUND)
			}
			return fmt.Errorf("查询商品分类失败: %w", err)
		}

		hasProducts, err := txRepo.HasProducts(ctx, id)
		if err != nil {
			return fmt.Errorf("检查分类关联商品失败: %w", err)
		}
		if hasProducts {
			return bizerr.New(CATEGORY_IN_USE)
		}

		deleted, err := txRepo.Delete(ctx, id)
		if err != nil {
			if errors.Is(err, gorm.ErrForeignKeyViolated) {
				return bizerr.New(CATEGORY_IN_USE)
			}
			return fmt.Errorf("删除商品分类失败: %w", err)
		}
		if !deleted {
			return bizerr.New(CATEGORY_NOT_FOUND)
		}
		return nil
	})
}

func validateCategoryName(raw string) (string, error) {
	name := strings.TrimSpace(raw)
	if name == "" {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "name",
			Message: "不能为空",
		})
	}
	if utf8.RuneCountInString(name) > CategoryNameMaxLen {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "name",
			Message: fmt.Sprintf("不能超过 %d 个字符", CategoryNameMaxLen),
		})
	}
	return name, nil
}

func parseCategoryStatus(raw string, fallback CategoryStatus) (CategoryStatus, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return fallback, nil
	}
	status := CategoryStatus(trimmed)
	if status != CategoryStatusActive && status != CategoryStatusDisabled {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "status",
			Message: "必须是以下取值之一: ACTIVE DISABLED",
		})
	}
	return status, nil
}

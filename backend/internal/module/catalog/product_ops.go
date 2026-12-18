package catalog

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"mime/multipart"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/filestore"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/idparse"
)

const (
	productCoverCategory    = "products"
	productStatusBatchLimit = 50
)

// CoverMaxSize 返回商品封面单文件最大字节上限，供 HTTP 层提前限制请求体总大小。
func (s *ProductService) CoverMaxSize() int64 {
	return s.store.MaxSize()
}

// UpdateCover 上传并更换商品主图（相对路径入库），保留落盘前存在性校验与短事务防孤儿清理。
func (s *ProductService) UpdateCover(ctx context.Context, productID int64, fh *multipart.FileHeader) (*Product, error) {
	if _, err := s.products.FindByID(ctx, productID); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, bizerr.New(PRODUCT_NOT_FOUND)
		}
		return nil, fmt.Errorf("查询商品失败: %w", err)
	}

	saved, err := s.store.Save(productCoverCategory, fh, filestore.ImageRule(0))
	if err != nil {
		return nil, err
	}

	var (
		updated      *Product
		oldCoverPath string
	)
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txProducts := s.products.WithTx(tx)
		p, err := txProducts.FindByID(ctx, productID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(PRODUCT_NOT_FOUND)
			}
			return fmt.Errorf("查询商品失败: %w", err)
		}
		oldCoverPath = p.CoverPath

		if err := txProducts.UpdateCoverPath(ctx, p, saved.URL); err != nil {
			return fmt.Errorf("更新商品封面路径失败: %w", err)
		}
		updated = p
		return nil
	})
	if err != nil {
		if delErr := s.store.Delete(saved.URL); delErr != nil {
			slog.WarnContext(ctx, "清理失败商品封面异常", "path", saved.URL, "error", delErr)
		}
		return nil, err
	}

	if oldCoverPath != "" && oldCoverPath != saved.URL {
		referenced := false
		if s.coverChecker != nil {
			ref, refErr := s.coverChecker.IsCoverPathReferenced(ctx, oldCoverPath)
			if refErr != nil {
				referenced = true
				slog.WarnContext(ctx, "检查商品旧封面引用失败，已保留旧文件", "path", oldCoverPath, "error", refErr)
			} else {
				referenced = ref
			}
		}
		if !referenced {
			if delErr := s.store.Delete(oldCoverPath); delErr != nil {
				slog.WarnContext(ctx, "清理旧商品封面失败", "path", oldCoverPath, "error", delErr)
			}
		}
	}

	return updated, nil
}

// BatchUpdateStatus 批量上架或下架商品（单次上限 50 条）。
func (s *ProductService) BatchUpdateStatus(ctx context.Context, rawIDs []string, rawStatus string) (int64, error) {
	ids, err := idparse.ParseSlice(rawIDs, productStatusBatchLimit)
	if err != nil {
		return 0, err
	}
	status, err := parseProductStatus(rawStatus, "")
	if err != nil {
		return 0, err
	}

	var updated int64
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txProducts := s.products.WithTx(tx)
		foundIDs, err := txProducts.FindIDs(ctx, ids)
		if err != nil {
			return fmt.Errorf("校验目标商品失败: %w", err)
		}
		if len(foundIDs) != len(ids) {
			return bizerr.New(PRODUCT_NOT_FOUND)
		}

		affected, err := txProducts.BatchUpdateStatus(ctx, foundIDs, status)
		if err != nil {
			return fmt.Errorf("批量更新商品状态失败: %w", err)
		}
		updated = affected
		return nil
	})
	if err != nil {
		return 0, err
	}
	return updated, nil
}

// AdjustStock 按增量 delta 原子增减商品库存（delta > 0 补货，delta < 0 扣减），保证库存不为负。
func (s *ProductService) AdjustStock(ctx context.Context, productID int64, delta int) (*Product, error) {
	if delta == 0 {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "delta",
			Message: "不能为 0",
		})
	}

	var updated *Product
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txProducts := s.products.WithTx(tx)
		ok, err := txProducts.AdjustStock(ctx, productID, delta)
		if err != nil {
			return fmt.Errorf("调整商品库存失败: %w", err)
		}
		if !ok {
			if _, err := txProducts.FindByID(ctx, productID); err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					return bizerr.New(PRODUCT_NOT_FOUND)
				}
				return fmt.Errorf("查询商品失败: %w", err)
			}
			return bizerr.New(INSUFFICIENT_STOCK)
		}

		p, err := txProducts.FindByID(ctx, productID)
		if err != nil {
			return fmt.Errorf("查询调整后商品失败: %w", err)
		}
		updated = p
		return nil
	})
	if err != nil {
		return nil, err
	}
	return updated, nil
}

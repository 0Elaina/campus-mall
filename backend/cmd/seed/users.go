package main

import (
	"context"
	"errors"
	"fmt"
	"time"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	"github.com/0Elaina/campus-mall/backend/internal/module/address"
	"github.com/0Elaina/campus-mall/backend/internal/module/wallet"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

const demoUserPassword = "Demo@123456"

type addressSpec struct {
	RecipientName string
	Phone         string
	Building      string
	Room          string
	IsDefault     bool
}

type userSpec struct {
	Username  string
	Nickname  string
	DaysAgo   int
	Addresses []addressSpec
}

var demoUsers = []userSpec{
	{
		Username: "demo_student",
		Nickname: "林同学",
		DaysAgo:  6,
		Addresses: []addressSpec{
			{RecipientName: "林同学", Phone: "13800001001", Building: "北苑 3 栋", Room: "405", IsDefault: true},
			{RecipientName: "林同学", Phone: "13800001001", Building: "南苑 1 栋", Room: "202", IsDefault: false},
		},
	},
	{
		Username: "demo_lily",
		Nickname: "陈同学",
		DaysAgo:  3,
		Addresses: []addressSpec{
			{RecipientName: "陈同学", Phone: "13800001002", Building: "南苑 2 栋", Room: "318", IsDefault: true},
		},
	},
}

type seededUser struct {
	Account   account.UserAccount
	Wallet    wallet.Wallet
	Addresses []address.Address
}

func seedUsers(ctx context.Context, tx *gorm.DB, now time.Time) (map[string]seededUser, int, error) {
	passwordHash, err := pkgauth.HashPassword(demoUserPassword)
	if err != nil {
		return nil, 0, fmt.Errorf("加密演示账号密码失败: %w", err)
	}

	users := make(map[string]seededUser, len(demoUsers))
	created := 0
	for _, spec := range demoUsers {
		createdAt := localDayTimeUTC(now, spec.DaysAgo, 10, 0)
		var acc account.UserAccount
		err := tx.WithContext(ctx).Where("username = ?", spec.Username).First(&acc).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			acc = account.UserAccount{
				Username:     spec.Username,
				PasswordHash: &passwordHash,
				Nickname:     spec.Nickname,
				AccountType:  pkgauth.AccountTypeUser,
				Role:         pkgauth.RoleUser,
				Status:       account.StatusActive,
				CreatedAt:    createdAt,
				UpdatedAt:    createdAt,
			}
			if err := tx.WithContext(ctx).Create(&acc).Error; err != nil {
				return nil, 0, fmt.Errorf("创建演示账号 %s 失败: %w", spec.Username, err)
			}
			created++
		} else if err != nil {
			return nil, 0, fmt.Errorf("查询演示账号 %s 失败: %w", spec.Username, err)
		} else if acc.AccountType != pkgauth.AccountTypeUser {
			return nil, 0, fmt.Errorf("用户名 %s 已被非 C 端账号占用，请更换或清理后重试", spec.Username)
		}

		var w wallet.Wallet
		err = tx.WithContext(ctx).Where("account_id = ?", acc.ID).First(&w).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			w = wallet.Wallet{
				AccountID:    acc.ID,
				BalanceCents: 0,
				CreatedAt:    createdAt,
				UpdatedAt:    createdAt,
			}
			if err := tx.WithContext(ctx).Create(&w).Error; err != nil {
				return nil, 0, fmt.Errorf("创建演示钱包 %s 失败: %w", spec.Username, err)
			}
		} else if err != nil {
			return nil, 0, fmt.Errorf("查询演示钱包 %s 失败: %w", spec.Username, err)
		}

		var addrs []address.Address
		if err := tx.WithContext(ctx).Where("account_id = ?", acc.ID).Order("id ASC").Find(&addrs).Error; err != nil {
			return nil, 0, fmt.Errorf("查询演示地址 %s 失败: %w", spec.Username, err)
		}
		if len(addrs) == 0 {
			for _, as := range spec.Addresses {
				a := address.Address{
					AccountID:     acc.ID,
					RecipientName: as.RecipientName,
					Phone:         as.Phone,
					Building:      as.Building,
					Room:          as.Room,
					IsDefault:     as.IsDefault,
					CreatedAt:     createdAt,
					UpdatedAt:     createdAt,
				}
				if err := tx.WithContext(ctx).Create(&a).Error; err != nil {
					return nil, 0, fmt.Errorf("创建演示地址失败: %w", err)
				}
				addrs = append(addrs, a)
			}
		}

		users[spec.Username] = seededUser{
			Account:   acc,
			Wallet:    w,
			Addresses: addrs,
		}
	}
	return users, created, nil
}

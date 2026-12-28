package account

import (
	"context"
	"fmt"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

// ResolveAuthMethods 根据密码哈希与第三方身份计算账号的登录方式，并按固定顺序输出。
func ResolveAuthMethods(acc *UserAccount, identities []Identity) []pkgauth.AuthMethod {
	bound := make(map[pkgauth.AuthMethod]struct{}, len(identities))
	for _, identity := range identities {
		bound[identity.Provider] = struct{}{}
	}

	methods := make([]pkgauth.AuthMethod, 0, len(bound)+1)
	for _, method := range pkgauth.OrderedAuthMethods() {
		switch {
		case method == pkgauth.AuthMethodPassword:
			if acc.HasPassword() {
				methods = append(methods, method)
			}
		default:
			if _, ok := bound[method]; ok {
				methods = append(methods, method)
			}
		}
	}
	return methods
}

// AuthMethods 查询单个账号当前可用的登录方式。
func (s *Service) AuthMethods(ctx context.Context, acc *UserAccount) ([]pkgauth.AuthMethod, error) {
	identities, err := s.identities.ListByAccountID(ctx, acc.ID)
	if err != nil {
		return nil, fmt.Errorf("查询账号登录方式失败: %w", err)
	}
	return ResolveAuthMethods(acc, identities), nil
}

// AuthMethodsForAccounts 批量装配账号列表的登录方式，避免逐账号查询。
func (s *Service) AuthMethodsForAccounts(ctx context.Context, accounts []UserAccount) (map[int64][]pkgauth.AuthMethod, error) {
	accountIDs := make([]int64, 0, len(accounts))
	for i := range accounts {
		accountIDs = append(accountIDs, accounts[i].ID)
	}
	identities, err := s.identities.ListByAccountIDs(ctx, accountIDs)
	if err != nil {
		return nil, fmt.Errorf("批量查询账号登录方式失败: %w", err)
	}

	grouped := make(map[int64][]Identity, len(accounts))
	for _, identity := range identities {
		grouped[identity.AccountID] = append(grouped[identity.AccountID], identity)
	}

	result := make(map[int64][]pkgauth.AuthMethod, len(accounts))
	for i := range accounts {
		result[accounts[i].ID] = ResolveAuthMethods(&accounts[i], grouped[accounts[i].ID])
	}
	return result, nil
}

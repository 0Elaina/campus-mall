package auth

import "slices"

// AccountType 表示账号所属端类型，系统仅包含 C 端（USER）与 B 端（ADMIN）。
type AccountType string

const (
	AccountTypeUser  AccountType = "USER"
	AccountTypeAdmin AccountType = "ADMIN"
)

// Role 表示 AccountType 下的互斥单角色。
type Role string

const (
	RoleUser  Role = "USER"
	RoleAdmin Role = "ADMIN"
)

// accountTypeRoles 维护每个 AccountType 允许的互斥角色集合，后续同端扩展角色直接在此追加。
var accountTypeRoles = map[AccountType][]Role{
	AccountTypeUser:  {RoleUser},
	AccountTypeAdmin: {RoleAdmin},
}

// Principal 表示已认证请求的主体身份信息。
type Principal struct {
	UserID      int64
	AccountType AccountType
	Role        Role
}

// IsValid 判断账号类型是否受支持。
func (t AccountType) IsValid() bool {
	_, ok := accountTypeRoles[t]
	return ok
}

// IsValid 判断角色是否已定义。
func (r Role) IsValid() bool {
	for _, roles := range accountTypeRoles {
		if slices.Contains(roles, r) {
			return true
		}
	}
	return false
}

// IsRoleAllowed 判断指定角色是否归属于给定账号类型。
func IsRoleAllowed(accountType AccountType, role Role) bool {
	roles, ok := accountTypeRoles[accountType]
	if !ok {
		return false
	}
	return slices.Contains(roles, role)
}

package auth

import "slices"

// AuthMethod 表示账号可用的一种登录方式，第三方提供方取值与 OAuth 回调路径保持一致。
type AuthMethod string

const (
	AuthMethodPassword AuthMethod = "password"
	AuthMethodGitHub   AuthMethod = "github"
	AuthMethodGoogle   AuthMethod = "google"
)

var authMethodOrder = []AuthMethod{
	AuthMethodPassword,
	AuthMethodGitHub,
	AuthMethodGoogle,
}

// OrderedAuthMethods 返回对外展示登录方式时使用的固定顺序副本。
func OrderedAuthMethods() []AuthMethod {
	return slices.Clone(authMethodOrder)
}

// IsOAuthProvider 判断登录方式是否为已支持的第三方 OAuth 提供方。
func IsOAuthProvider(method AuthMethod) bool {
	return method == AuthMethodGitHub || method == AuthMethodGoogle
}

// ParseOAuthProvider 将路径或配置中的提供方名称解析为受支持的登录方式。
func ParseOAuthProvider(raw string) (AuthMethod, bool) {
	method := AuthMethod(raw)
	if !IsOAuthProvider(method) {
		return "", false
	}
	return method, true
}

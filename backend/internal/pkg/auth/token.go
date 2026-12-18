package auth

import (
	"errors"
	"fmt"
	"strconv"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

const (
	// MinSecretLen HS256 签名密钥最小字节长度（RFC 7518 §3.2）。
	MinSecretLen     = 32
	tokenTypeAccess  = "access"
	tokenTypeRefresh = "refresh"
)

// TokenConfig 定义双 JWT 令牌的签发与校验配置。
type TokenConfig struct {
	Secret     string        `mapstructure:"secret"`
	Issuer     string        `mapstructure:"issuer"`
	AccessTTL  time.Duration `mapstructure:"access_ttl"`
	RefreshTTL time.Duration `mapstructure:"refresh_ttl"`
}

// RefreshTokenInfo 表示解析后的刷新令牌核心信息。
type RefreshTokenInfo struct {
	TokenID   string
	UserID    int64
	ExpiresAt time.Time
}

type accessClaims struct {
	TokenType   string      `json:"token_type"`
	AccountType AccountType `json:"account_type"`
	Role        Role        `json:"role"`
	jwt.RegisteredClaims
}

type refreshClaims struct {
	TokenType string `json:"token_type"`
	jwt.RegisteredClaims
}

// TokenManager 负责 Access Token 与 Refresh Token（均为 HS256 JWT）的签发与解析。
type TokenManager struct {
	secret     []byte
	issuer     string
	accessTTL  time.Duration
	refreshTTL time.Duration
}

// NewTokenManager 创建令牌管理器。
func NewTokenManager(cfg TokenConfig) (*TokenManager, error) {
	if strx.IsBlank(cfg.Secret) || len(cfg.Secret) < MinSecretLen {
		return nil, fmt.Errorf("auth.secret 长度不能少于 %d 字节", MinSecretLen)
	}
	if cfg.AccessTTL <= 0 {
		return nil, errors.New("auth.access_ttl 必须大于 0")
	}
	if cfg.RefreshTTL <= 0 {
		return nil, errors.New("auth.refresh_ttl 必须大于 0")
	}

	return &TokenManager{
		secret:     []byte(cfg.Secret),
		issuer:     strx.DefaultIfBlank(cfg.Issuer, "campus-mall"),
		accessTTL:  cfg.AccessTTL,
		refreshTTL: cfg.RefreshTTL,
	}, nil
}

// RefreshTTL 返回刷新令牌的有效期配置。
func (m *TokenManager) RefreshTTL() time.Duration {
	return m.refreshTTL
}

// GenerateAccessToken 为指定主体签发短效访问令牌，返回 JWT 字符串与过期时间（UTC）。
func (m *TokenManager) GenerateAccessToken(p Principal) (string, time.Time, error) {
	if p.UserID <= 0 || !IsRoleAllowed(p.AccountType, p.Role) {
		return "", time.Time{}, errors.New("无效的认证主体信息")
	}

	now := timex.NowUTC()
	expiresAt := now.Add(m.accessTTL)

	jti, err := uuid.NewV7()
	if err != nil {
		return "", time.Time{}, fmt.Errorf("生成令牌标识失败: %w", err)
	}

	claims := accessClaims{
		TokenType:   tokenTypeAccess,
		AccountType: p.AccountType,
		Role:        p.Role,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        jti.String(),
			Issuer:    m.issuer,
			Subject:   strconv.FormatInt(p.UserID, 10),
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(expiresAt),
		},
	}

	signed, err := jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(m.secret)
	if err != nil {
		return "", time.Time{}, fmt.Errorf("签发访问令牌失败: %w", err)
	}
	return signed, expiresAt, nil
}

// ParseAccessToken 解析并校验访问令牌；过期返回 TOKEN_EXPIRED，其余无效返回 UNAUTHORIZED。
func (m *TokenManager) ParseAccessToken(raw string) (Principal, error) {
	if strx.IsBlank(raw) {
		return Principal{}, bizerr.New(apicode.UNAUTHORIZED)
	}

	var claims accessClaims
	if err := m.parseClaims(raw, &claims); err != nil {
		return Principal{}, err
	}
	if claims.TokenType != tokenTypeAccess {
		return Principal{}, bizerr.New(apicode.UNAUTHORIZED)
	}

	userID, err := strconv.ParseInt(claims.Subject, 10, 64)
	if err != nil || userID <= 0 || !IsRoleAllowed(claims.AccountType, claims.Role) {
		return Principal{}, bizerr.New(apicode.UNAUTHORIZED)
	}

	return Principal{
		UserID:      userID,
		AccountType: claims.AccountType,
		Role:        claims.Role,
	}, nil
}

// GenerateRefreshToken 为指定账号签发带 UUIDv7 jti 的刷新令牌，返回 JWT 字符串、jti 与过期时间（UTC）。
func (m *TokenManager) GenerateRefreshToken(userID int64) (token string, tokenID string, expiresAt time.Time, err error) {
	if userID <= 0 {
		return "", "", time.Time{}, errors.New("无效的账号标识")
	}

	now := timex.NowUTC()
	expiresAt = now.Add(m.refreshTTL)

	jti, err := uuid.NewV7()
	if err != nil {
		return "", "", time.Time{}, fmt.Errorf("生成刷新令牌标识失败: %w", err)
	}
	tokenID = jti.String()

	claims := refreshClaims{
		TokenType: tokenTypeRefresh,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        tokenID,
			Issuer:    m.issuer,
			Subject:   strconv.FormatInt(userID, 10),
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(expiresAt),
		},
	}

	token, err = jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(m.secret)
	if err != nil {
		return "", "", time.Time{}, fmt.Errorf("签发刷新令牌失败: %w", err)
	}
	return token, tokenID, expiresAt, nil
}

// ParseRefreshToken 解析并校验刷新令牌，提取 jti、账号 ID 与过期时间。
func (m *TokenManager) ParseRefreshToken(raw string) (RefreshTokenInfo, error) {
	if strx.IsBlank(raw) {
		return RefreshTokenInfo{}, bizerr.New(apicode.UNAUTHORIZED)
	}

	var claims refreshClaims
	if err := m.parseClaims(raw, &claims); err != nil {
		return RefreshTokenInfo{}, err
	}
	if claims.TokenType != tokenTypeRefresh || strx.IsBlank(claims.ID) || claims.ExpiresAt == nil {
		return RefreshTokenInfo{}, bizerr.New(apicode.UNAUTHORIZED)
	}

	userID, err := strconv.ParseInt(claims.Subject, 10, 64)
	if err != nil || userID <= 0 {
		return RefreshTokenInfo{}, bizerr.New(apicode.UNAUTHORIZED)
	}

	return RefreshTokenInfo{
		TokenID:   claims.ID,
		UserID:    userID,
		ExpiresAt: claims.ExpiresAt.Time.UTC(),
	}, nil
}

func (m *TokenManager) parseClaims(raw string, dst jwt.Claims) error {
	_, err := jwt.ParseWithClaims(
		raw,
		dst,
		func(t *jwt.Token) (any, error) { return m.secret, nil },
		jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}),
		jwt.WithIssuer(m.issuer),
		jwt.WithTimeFunc(timex.NowUTC),
	)
	if err != nil {
		if errors.Is(err, jwt.ErrTokenExpired) {
			return bizerr.New(apicode.TOKEN_EXPIRED)
		}
		return bizerr.New(apicode.UNAUTHORIZED)
	}
	return nil
}

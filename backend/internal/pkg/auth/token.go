package auth

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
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
	MinSecretLen      = 32
	refreshTokenBytes = 32
)

// TokenConfig 定义双 Token 签发与校验配置。
type TokenConfig struct {
	Secret     string        `mapstructure:"secret"`
	Issuer     string        `mapstructure:"issuer"`
	AccessTTL  time.Duration `mapstructure:"access_ttl"`
	RefreshTTL time.Duration `mapstructure:"refresh_ttl"`
}

type accessClaims struct {
	AccountType AccountType `json:"account_type"`
	Role        Role        `json:"role"`
	jwt.RegisteredClaims
}

// TokenManager 负责 Access Token（JWT）签发解析与 Refresh Token 随机生成及摘要。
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

// RefreshTTL 返回 Refresh Token 的有效期配置。
func (m *TokenManager) RefreshTTL() time.Duration {
	return m.refreshTTL
}

// GenerateAccessToken 为指定主体签发短效 JWT Access Token，返回令牌字符串与过期时间（UTC）。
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

// ParseAccessToken 解析并校验 JWT Access Token；过期返回 TOKEN_EXPIRED，其余无效返回 UNAUTHORIZED。
func (m *TokenManager) ParseAccessToken(raw string) (Principal, error) {
	if strx.IsBlank(raw) {
		return Principal{}, bizerr.New(apicode.UNAUTHORIZED)
	}

	var claims accessClaims
	_, err := jwt.ParseWithClaims(
		raw,
		&claims,
		func(t *jwt.Token) (any, error) { return m.secret, nil },
		jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}),
		jwt.WithIssuer(m.issuer),
		jwt.WithTimeFunc(timex.NowUTC),
	)
	if err != nil {
		if errors.Is(err, jwt.ErrTokenExpired) {
			return Principal{}, bizerr.New(apicode.TOKEN_EXPIRED)
		}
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

// GenerateRefreshToken 生成高熵随机 Refresh Token 明文及其用于落库的 SHA-256 摘要。
func GenerateRefreshToken() (plain string, hash string, err error) {
	buf := make([]byte, refreshTokenBytes)
	if _, err := rand.Read(buf); err != nil {
		return "", "", fmt.Errorf("生成刷新令牌失败: %w", err)
	}
	plain = base64.RawURLEncoding.EncodeToString(buf)
	return plain, HashRefreshToken(plain), nil
}

// HashRefreshToken 计算 Refresh Token 的 SHA-256 十六进制摘要。
func HashRefreshToken(plain string) string {
	sum := sha256.Sum256([]byte(plain))
	return hex.EncodeToString(sum[:])
}

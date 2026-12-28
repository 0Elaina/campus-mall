package auth

import (
	"crypto/rand"
	"encoding/base64"
	"errors"
	"sync"
	"time"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	oauthpkg "github.com/0Elaina/campus-mall/backend/internal/pkg/oauth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

const flowTokenBytes = 32

// OAuthIntent 表示一次第三方授权是用于登录注册还是绑定已有账号。
type OAuthIntent string

const (
	OAuthIntentLogin OAuthIntent = "login"
	OAuthIntentBind  OAuthIntent = "bind"
)

type oauthState struct {
	Provider  pkgauth.AuthMethod
	Verifier  string
	Intent    OAuthIntent
	AccountID int64
	ReturnTo  string
	ExpiresAt time.Time
}

type oauthPending struct {
	Provider             pkgauth.AuthMethod
	Identity             oauthpkg.ExternalIdentity
	Intent               OAuthIntent
	InitiatedByAccountID int64
	BoundIdentityID      int64
	ReturnTo             string
	ExpiresAt            time.Time
}

// OAuthFlowStore 在单进程内存中保存短期授权状态与一次性登录交换码，不持久化任何外部令牌。
type OAuthFlowStore struct {
	mu          sync.Mutex
	states      map[string]oauthState
	codes       map[string]oauthPending
	stateTTL    time.Duration
	exchangeTTL time.Duration
	now         func() time.Time
}

func NewOAuthFlowStore(stateTTL, exchangeTTL time.Duration) *OAuthFlowStore {
	return &OAuthFlowStore{
		states:      make(map[string]oauthState),
		codes:       make(map[string]oauthPending),
		stateTTL:    stateTTL,
		exchangeTTL: exchangeTTL,
		now:         timex.NowUTC,
	}
}

func (s *OAuthFlowStore) CreateState(provider pkgauth.AuthMethod, verifier string, intent OAuthIntent, accountID int64, returnTo string) (string, error) {
	raw, err := randomFlowToken()
	if err != nil {
		return "", err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	now := s.now()
	s.pruneStates(now)
	s.states[raw] = oauthState{
		Provider:  provider,
		Verifier:  verifier,
		Intent:    intent,
		AccountID: accountID,
		ReturnTo:  returnTo,
		ExpiresAt: now.Add(s.stateTTL),
	}
	return raw, nil
}

func (s *OAuthFlowStore) ConsumeState(raw string) (oauthState, bool) {
	if raw == "" {
		return oauthState{}, false
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	state, ok := s.states[raw]
	if !ok {
		return oauthState{}, false
	}
	delete(s.states, raw)
	if !state.ExpiresAt.After(s.now()) {
		return oauthState{}, false
	}
	return state, true
}

func (s *OAuthFlowStore) CreatePendingCode(provider pkgauth.AuthMethod, identity oauthpkg.ExternalIdentity, intent OAuthIntent, initiatedByAccountID, boundIdentityID int64, returnTo string) (string, error) {
	raw, err := randomFlowToken()
	if err != nil {
		return "", err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	now := s.now()
	s.pruneCodes(now)
	s.codes[raw] = oauthPending{
		Provider:             provider,
		Identity:             identity,
		Intent:               intent,
		InitiatedByAccountID: initiatedByAccountID,
		BoundIdentityID:      boundIdentityID,
		ReturnTo:             returnTo,
		ExpiresAt:            now.Add(s.exchangeTTL),
	}
	return raw, nil
}

func (s *OAuthFlowStore) ConsumePendingCode(raw string) (oauthPending, bool) {
	if raw == "" {
		return oauthPending{}, false
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	entry, ok := s.codes[raw]
	if !ok {
		return oauthPending{}, false
	}
	delete(s.codes, raw)
	if !entry.ExpiresAt.After(s.now()) {
		return oauthPending{}, false
	}
	return entry, true
}

func (s *OAuthFlowStore) pruneStates(now time.Time) {
	for key, state := range s.states {
		if !state.ExpiresAt.After(now) {
			delete(s.states, key)
		}
	}
}

func (s *OAuthFlowStore) pruneCodes(now time.Time) {
	for key, pending := range s.codes {
		if !pending.ExpiresAt.After(now) {
			delete(s.codes, key)
		}
	}
}

func randomFlowToken() (string, error) {
	buf := make([]byte, flowTokenBytes)
	if _, err := rand.Read(buf); err != nil {
		return "", errors.New("生成第三方登录随机状态失败")
	}
	return base64.RawURLEncoding.EncodeToString(buf), nil
}

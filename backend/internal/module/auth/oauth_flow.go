package auth

import (
	"crypto/rand"
	"encoding/base64"
	"errors"
	"sync"
	"time"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

const (
	maxPendingOAuthStates   = 4096
	maxPendingExchangeCodes = 4096
	flowTokenBytes          = 32
)

// OAuthIntent 表示一次第三方授权是用于登录注册还是绑定已有账号。
type OAuthIntent string

const (
	OAuthIntentLogin OAuthIntent = "login"
	OAuthIntentBind  OAuthIntent = "bind"
)

// ErrOAuthFlowBusy 表示进程内待处理授权或交换码达到容量上限。
var ErrOAuthFlowBusy = errors.New("第三方登录待处理请求已达容量上限")

type oauthState struct {
	Provider  pkgauth.AuthMethod
	Verifier  string
	Intent    OAuthIntent
	AccountID int64
	ReturnTo  string
	ExpiresAt time.Time
}

type oauthExchange struct {
	AccountID int64
	ExpiresAt time.Time
}

// OAuthFlowStore 在单进程内存中保存短期授权状态与一次性登录交换码，不持久化任何外部令牌。
type OAuthFlowStore struct {
	mu          sync.Mutex
	states      map[string]oauthState
	codes       map[string]oauthExchange
	stateTTL    time.Duration
	exchangeTTL time.Duration
	now         func() time.Time
}

func NewOAuthFlowStore(stateTTL, exchangeTTL time.Duration) *OAuthFlowStore {
	return &OAuthFlowStore{
		states:      make(map[string]oauthState),
		codes:       make(map[string]oauthExchange),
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
	if len(s.states) >= maxPendingOAuthStates {
		return "", ErrOAuthFlowBusy
	}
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

func (s *OAuthFlowStore) CreateExchangeCode(accountID int64) (string, error) {
	raw, err := randomFlowToken()
	if err != nil {
		return "", err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	now := s.now()
	s.pruneCodes(now)
	if len(s.codes) >= maxPendingExchangeCodes {
		return "", ErrOAuthFlowBusy
	}
	s.codes[raw] = oauthExchange{AccountID: accountID, ExpiresAt: now.Add(s.exchangeTTL)}
	return raw, nil
}

func (s *OAuthFlowStore) ConsumeExchangeCode(raw string) (int64, bool) {
	if raw == "" {
		return 0, false
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	entry, ok := s.codes[raw]
	if !ok {
		return 0, false
	}
	delete(s.codes, raw)
	if !entry.ExpiresAt.After(s.now()) {
		return 0, false
	}
	return entry.AccountID, true
}

func (s *OAuthFlowStore) pruneStates(now time.Time) {
	for key, state := range s.states {
		if !state.ExpiresAt.After(now) {
			delete(s.states, key)
		}
	}
}

func (s *OAuthFlowStore) pruneCodes(now time.Time) {
	for key, entry := range s.codes {
		if !entry.ExpiresAt.After(now) {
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

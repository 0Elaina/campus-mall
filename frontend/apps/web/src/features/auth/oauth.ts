import {
  AUTH_METHOD_LABELS,
  type OAuthAuthorizeResult,
  type OAuthProvider,
} from '@campus-mall/shared'
import { useQuery } from '@tanstack/react-query'
import { authApi } from '@/lib/runtime'

export const oauthProviderKeys = {
  enabled: ['auth', 'oauth-providers'] as const,
}

function rememberOAuthState(
  intent: 'login' | 'bind',
  provider: OAuthProvider,
  state: string,
): void {
  window.sessionStorage.setItem(
    `campus-mall:oauth-state:${intent}:${provider}`,
    state,
  )
}

export function redirectToOAuth(
  result: OAuthAuthorizeResult,
  intent: 'login' | 'bind',
  provider: OAuthProvider,
): void {
  rememberOAuthState(intent, provider, result.state)
  window.location.assign(result.authorize_url)
}

export function consumeOAuthState(
  intent: 'login' | 'bind',
  provider: OAuthProvider | null,
): string | null {
  if (!provider) {
    return null
  }
  const key = `campus-mall:oauth-state:${intent}:${provider}`
  const state = window.sessionStorage.getItem(key)
  window.sessionStorage.removeItem(key)
  return state
}

export function isOAuthProvider(
  value: string | null | undefined,
): value is OAuthProvider {
  return value === 'github' || value === 'google'
}

export function useOAuthProviders() {
  return useQuery({
    queryKey: oauthProviderKeys.enabled,
    queryFn: () => authApi.listOAuthProviders(),
    select: (result) => result.providers,
    staleTime: 60_000,
    meta: { silentError: true },
  })
}

export function getOAuthErrorMessage(
  code: string | null,
  provider?: OAuthProvider | null,
): string {
  const label = provider ? AUTH_METHOD_LABELS[provider] : '第三方'
  switch (code) {
    case 'OAUTH_PROVIDER_DENIED':
      return '已取消第三方授权'
    case 'OAUTH_PROVIDER_DISABLED':
      return '该第三方登录方式未启用'
    case 'OAUTH_STATE_INVALID':
      return '授权已失效，请重新发起登录'
    case 'OAUTH_PROVIDER_ERROR':
      return '第三方登录服务异常，请稍后重试'
    case 'OAUTH_EXCHANGE_CODE_INVALID':
      return '登录凭证已失效，请重新登录'
    case 'OAUTH_IDENTITY_ALREADY_BOUND':
      return `该 ${label} 账号已绑定其他 Campus Mall 账号`
    case 'OAUTH_PROVIDER_ALREADY_BOUND':
      return `当前账号已绑定该平台的另一个 ${label} 账号，请先解绑`
    case 'LAST_AUTH_METHOD':
      return '至少需要保留一种登录方式，无法解绑最后一个登录方式'
    case 'ACCOUNT_DISABLED':
      return '账号已被禁用，请联系管理员'
    default:
      return '第三方登录未完成，请重试'
  }
}

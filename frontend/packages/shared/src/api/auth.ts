import type { HttpClient } from '../http/client'
import type { Account, AuthSession } from '../types/api'
import type {
  LoginPayload,
  OAuthAuthorizePayload,
  OAuthAuthorizeResult,
  OAuthProvidersResult,
  RegisterPayload,
} from '../types/auth'
import type { OAuthProvider } from '../types/api'

export interface AuthApi {
  loginUser(payload: LoginPayload): Promise<AuthSession>
  loginAdmin(payload: LoginPayload): Promise<AuthSession>
  register(payload: RegisterPayload): Promise<AuthSession>
  listOAuthProviders(): Promise<OAuthProvidersResult>
  startOAuthLogin(
    provider: OAuthProvider,
    payload: OAuthAuthorizePayload,
  ): Promise<OAuthAuthorizeResult>
  exchangeOAuthCode(code: string): Promise<AuthSession>
  startOAuthBind(provider: OAuthProvider): Promise<OAuthAuthorizeResult>
  confirmOAuthBind(provider: OAuthProvider, code: string): Promise<Account>
  unbindOAuth(provider: OAuthProvider): Promise<void>
  logout(refreshToken: string): Promise<void>
  getMe(): Promise<Account>
}

export function createAuthApi(http: HttpClient): AuthApi {
  return {
    loginUser: (payload) =>
      http.post<AuthSession>('/auth/login', payload, { skipAuth: true }),
    loginAdmin: (payload) =>
      http.post<AuthSession>('/admin/auth/login', payload, { skipAuth: true }),
    register: (payload) =>
      http.post<AuthSession>('/auth/register', payload, { skipAuth: true }),
    listOAuthProviders: () =>
      http.get<OAuthProvidersResult>('/auth/oauth/providers', {
        skipAuth: true,
      }),
    startOAuthLogin: (provider, payload) =>
      http.post<OAuthAuthorizeResult>(
        `/auth/oauth/${provider}/authorize`,
        payload,
        { skipAuth: true },
      ),
    exchangeOAuthCode: (code) =>
      http.post<AuthSession>(
        '/auth/oauth/exchange',
        { code },
        { skipAuth: true },
      ),
    startOAuthBind: (provider) =>
      http.post<OAuthAuthorizeResult>(`/auth/oauth/${provider}/binding`),
    confirmOAuthBind: (provider, code) =>
      http.post<Account>(`/auth/oauth/${provider}/binding/confirm`, { code }),
    unbindOAuth: (provider) =>
      http.delete<void>(`/auth/oauth/${provider}/binding`),
    logout: (refreshToken) =>
      http.post<void>(
        '/auth/logout',
        { refresh_token: refreshToken },
        { skipAuth: true },
      ),
    getMe: () => http.get<Account>('/auth/me'),
  }
}

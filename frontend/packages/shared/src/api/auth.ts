import type { HttpClient } from '../http/client'
import type { Account, AuthSession } from '../types/api'
import type { LoginPayload, RegisterPayload } from '../types/auth'

export interface AuthApi {
  loginUser(payload: LoginPayload): Promise<AuthSession>
  loginAdmin(payload: LoginPayload): Promise<AuthSession>
  register(payload: RegisterPayload): Promise<AuthSession>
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
    logout: (refreshToken) =>
      http.post<void>(
        '/auth/logout',
        { refresh_token: refreshToken },
        { skipAuth: true },
      ),
    getMe: () => http.get<Account>('/auth/me'),
  }
}

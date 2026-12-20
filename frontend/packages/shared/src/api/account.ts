import type { SessionRequestOptions } from '../auth/auth-session'
import type { HttpClient } from '../http/client'
import type { Account, PageResult } from '../types/api'
import type {
  AdminAccountQuery,
  BatchAccountStatusPayload,
  BatchAccountStatusResult,
  ChangePasswordPayload,
  ResetAccountPasswordPayload,
  UpdateProfilePayload,
} from '../types/auth'

export interface AccountApi {
  updateProfile(payload: UpdateProfilePayload): Promise<Account>
  uploadAvatar(file: File): Promise<Account>
  changePassword(payload: ChangePasswordPayload): Promise<void>
  listAdminAccounts(
    query?: AdminAccountQuery,
    options?: SessionRequestOptions,
  ): Promise<PageResult<Account>>
  batchUpdateAccountStatus(
    payload: BatchAccountStatusPayload,
    options?: SessionRequestOptions,
  ): Promise<BatchAccountStatusResult>
  resetAccountPassword(
    id: string,
    payload: ResetAccountPasswordPayload,
    options?: SessionRequestOptions,
  ): Promise<void>
}

export function createAccountApi(http: HttpClient): AccountApi {
  return {
    updateProfile: (payload) =>
      http.patch<Account>('/account/profile', payload),
    uploadAvatar: (file) => {
      const formData = new FormData()
      formData.append('file', file)
      return http.post<Account>('/account/avatar', formData)
    },
    changePassword: (payload) =>
      http.put<void>('/account/password', payload),
    listAdminAccounts: (query, options) =>
      http.get<PageResult<Account>>('/admin/accounts', {
        params: query,
        expectedSession: options?.expectedSession,
      }),
    batchUpdateAccountStatus: (payload, options) =>
      http.patch<BatchAccountStatusResult>('/admin/accounts/status', payload, {
        expectedSession: options?.expectedSession,
      }),
    resetAccountPassword: (id, payload, options) =>
      http.put<void>(
        `/admin/accounts/${encodeURIComponent(id)}/password`,
        payload,
        { expectedSession: options?.expectedSession },
      ),
  }
}

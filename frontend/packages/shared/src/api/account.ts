import type { HttpClient } from '../http/client'
import type { Account } from '../types/api'
import type { ChangePasswordPayload, UpdateProfilePayload } from '../types/auth'

export interface AccountApi {
  updateProfile(payload: UpdateProfilePayload): Promise<Account>
  uploadAvatar(file: File): Promise<Account>
  changePassword(payload: ChangePasswordPayload): Promise<void>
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
  }
}

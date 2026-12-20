import type { AccountStatus, PageQuery } from './api'
import { IMAGE_UPLOAD_RULES } from '../utils/media'

export const CREDENTIAL_RULES = {
  usernameMin: 4,
  usernameMax: 32,
  passwordMin: 6,
  passwordMax: 64,
  nicknameMax: 32,
  visibleAsciiRegex: /^[\x21-\x7e]+$/,
} as const

export const ACCOUNT_ADMIN_RULES = {
  batchStatusMax: 50,
  pageSize: 20,
} as const

/** @deprecated 请直接使用 IMAGE_UPLOAD_RULES */
export const AVATAR_RULES = {
  maxSizeBytes: IMAGE_UPLOAD_RULES.defaultMaxSizeMB * 1024 * 1024,
  maxSizeMB: IMAGE_UPLOAD_RULES.defaultMaxSizeMB,
  acceptTypes: IMAGE_UPLOAD_RULES.acceptTypes,
  acceptAttr: IMAGE_UPLOAD_RULES.acceptAttr,
} as const

export interface LoginPayload {
  username: string
  password: string
}

export interface RegisterPayload {
  username: string
  password: string
  nickname?: string
}

export interface UpdateProfilePayload {
  nickname: string
}

export interface ChangePasswordPayload {
  old_password: string
  new_password: string
}

export interface AdminAccountQuery extends PageQuery {
  keyword?: string
  status?: AccountStatus
}

export interface BatchAccountStatusPayload {
  ids: string[]
  status: AccountStatus
}

export interface BatchAccountStatusResult {
  updated_count: number
}

export interface ResetAccountPasswordPayload {
  new_password: string
}

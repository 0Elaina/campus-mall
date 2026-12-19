export const CREDENTIAL_RULES = {
  usernameMin: 4,
  usernameMax: 32,
  passwordMin: 6,
  passwordMax: 64,
  nicknameMax: 32,
  visibleAsciiRegex: /^[\x21-\x7e]+$/,
} as const

export const AVATAR_RULES = {
  maxSizeBytes: 10 * 1024 * 1024,
  maxSizeMB: 10,
  acceptTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const,
  acceptAttr: 'image/jpeg,image/png,image/webp,image/gif',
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

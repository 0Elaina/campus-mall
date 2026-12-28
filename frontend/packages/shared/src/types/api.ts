export interface FieldError {
  field: string
  message: string
}

export interface ApiResponse<T = unknown> {
  code: string
  message: string
  data?: T
  errors?: FieldError[]
}

export interface PageQuery {
  page?: number
  page_size?: number
}

export interface PageResult<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export type AccountType = 'USER' | 'ADMIN'

export type AccountStatus = 'ACTIVE' | 'DISABLED'

export type AuthMethod = 'password' | 'github' | 'google'

export type OAuthProvider = Exclude<AuthMethod, 'password'>

export interface Account {
  id: string
  username: string
  nickname: string
  avatar_path: string
  account_type: AccountType
  role: string
  status: AccountStatus
  auth_methods: AuthMethod[]
  created_at: string
}

export interface AuthSession {
  access_token: string
  access_expires_at: string
  refresh_token: string
  refresh_expires_at: string
  account: Account
}

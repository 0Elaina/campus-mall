export { createAccountApi, type AccountApi } from './api/account'
export { createAuthApi, type AuthApi } from './api/auth'
export { createStoreApi, type StoreApi } from './api/store'
export {
  applyAuthSessionIfSignedOut,
  captureSessionIdentity,
  isSameSession,
  syncAccountProfile,
  type SessionIdentity,
} from './auth/auth-session'
export { createAuthStore, type AuthState, type AuthStore } from './auth/auth-store'
export { ApiError, isApiError } from './http/api-error'
export {
  createHttpClient,
  type HttpClient,
  type HttpClientOptions,
} from './http/client'
export { createQueryClient, type RequestMeta } from './http/query-client'
export type {
  Account,
  AccountStatus,
  AccountType,
  ApiResponse,
  AuthSession,
  FieldError,
  PageQuery,
  PageResult,
} from './types/api'
export {
  AVATAR_RULES,
  CREDENTIAL_RULES,
  type ChangePasswordPayload,
  type LoginPayload,
  type RegisterPayload,
  type UpdateProfilePayload,
} from './types/auth'
export type { StoreInfo, StoreStatus } from './types/store'
export { cn } from './utils/cn'
export {
  formatDate,
  formatDateTime,
  formatPrice,
  newIdempotencyKey,
  resolveMediaUrl,
} from './utils/format'
export { getAccountInitials, resolveSafeRedirect } from './utils/url'

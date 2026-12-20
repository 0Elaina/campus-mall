export { createAccountApi, type AccountApi } from './api/account'
export { createAuthApi, type AuthApi } from './api/auth'
export { createCatalogApi, type CatalogApi } from './api/catalog'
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
export {
  CATALOG_RULES,
  type AdjustProductStockPayload,
  type AdminProductQuery,
  type BatchProductStatusPayload,
  type BatchProductStatusResult,
  type Category,
  type CategoryPayload,
  type CategoryStatus,
  type CreateProductPayload,
  type Product,
  type ProductSort,
  type ProductStatus,
  type PublicProductQuery,
  type UpdateProductPayload,
} from './types/catalog'
export type { StoreInfo, StoreStatus } from './types/store'
export { cn } from './utils/cn'
export {
  formatCentsToYuanInput,
  formatDate,
  formatDateTime,
  formatPrice,
  newIdempotencyKey,
  parseYuanToCents,
  resolveMediaUrl,
} from './utils/format'
export {
  IMAGE_UPLOAD_RULES,
  validateImageFile,
  type ValidateImageOptions,
} from './utils/media'
export { getAccountInitials, resolveSafeRedirect } from './utils/url'

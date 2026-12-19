import axios, {
  type AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios'
import { toast } from 'sonner'
import { ApiError } from '@/lib/api-error'
import {
  loginPathFor,
  resolveSessionScope,
  useAuthStore,
} from '@/stores/auth'
import type { AccountType, ApiResponse, AuthSession } from '@/types/api'

declare module 'axios' {
  interface AxiosRequestConfig {
    sessionScope?: AccountType
    skipAuth?: boolean
    _retried?: boolean
  }
}

const API_BASE_URL = '/api/v1'
const SUCCESS_CODE = 'SUCCESS'

const rawClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
})

const refreshPromises: Record<AccountType, Promise<string> | null> = {
  USER: null,
  ADMIN: null,
}

let unauthorizedHandler: ((scope: AccountType) => void) | null = null

export function setUnauthorizedHandler(
  handler: (scope: AccountType) => void,
): void {
  unauthorizedHandler = handler
}

function redirectToLogin(scope: AccountType): void {
  if (unauthorizedHandler) {
    unauthorizedHandler(scope)
    return
  }
  if (typeof window !== 'undefined') {
    window.location.replace(loginPathFor(scope))
  }
}

function isApiEnvelope(value: unknown): value is ApiResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'code' in value &&
    typeof value.code === 'string' &&
    'message' in value &&
    typeof value.message === 'string'
  )
}

function refreshAccessToken(scope: AccountType): Promise<string> {
  const existing = refreshPromises[scope]
  if (existing) {
    return existing
  }

  const refreshToken = useAuthStore.getState().sessions[scope]?.refresh_token
  if (!refreshToken) {
    useAuthStore.getState().clearSession(scope)
    redirectToLogin(scope)
    return Promise.reject(
      new ApiError(401, 'TOKEN_EXPIRED', '登录已过期, 请重新登录', [], true),
    )
  }

  const task = axios
    .post<ApiResponse<AuthSession>>(
      `${API_BASE_URL}/auth/refresh`,
      { refresh_token: refreshToken },
      { timeout: 15_000 },
    )
    .then((res) => {
      const body = res.data
      if (body.code !== SUCCESS_CODE || !body.data) {
        throw new ApiError(res.status, body.code, body.message, body.errors)
      }
      useAuthStore.getState().setSession(body.data)
      return body.data.access_token
    })
    .catch((err: unknown) => {
      if (axios.isAxiosError(err) && !err.response) {
        throw toApiError(err)
      }
      useAuthStore.getState().clearSession(scope)
      toast.error('登录已过期, 请重新登录')
      redirectToLogin(scope)
      throw new ApiError(
        401,
        'TOKEN_EXPIRED',
        '登录已过期, 请重新登录',
        [],
        true,
      )
    })
    .finally(() => {
      refreshPromises[scope] = null
    })

  refreshPromises[scope] = task
  return task
}

function toApiError(error: AxiosError): ApiError {
  const status = error.response?.status ?? 0
  const data = error.response?.data

  if (isApiEnvelope(data)) {
    return new ApiError(status, data.code, data.message, data.errors)
  }
  if (error.code === 'ECONNABORTED') {
    return new ApiError(status, 'TIMEOUT', '请求超时, 请稍后重试')
  }
  if (!error.response) {
    return new ApiError(0, 'NETWORK_ERROR', '网络连接失败, 请检查网络或后端服务')
  }
  return new ApiError(status, 'INTERNAL_ERROR', '请求失败, 请稍后重试')
}

rawClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (config.skipAuth) {
    return config
  }
  const scope = config.sessionScope ?? resolveSessionScope(config.url)
  const accessToken = useAuthStore.getState().sessions[scope]?.access_token
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

rawClient.interceptors.response.use(
  (response) => {
    const body = response.data
    if (!isApiEnvelope(body)) {
      return body
    }
    if (body.code !== SUCCESS_CODE) {
      return Promise.reject(
        new ApiError(response.status, body.code, body.message, body.errors),
      )
    }
    return body.data
  },
  async (error: unknown) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error)
    }
    if (!axios.isAxiosError(error)) {
      return Promise.reject(
        new ApiError(0, 'UNKNOWN_ERROR', '发生未知错误, 请稍后重试'),
      )
    }

    const config = error.config
    const scope = config?.sessionScope ?? resolveSessionScope(config?.url)
    const apiError = toApiError(error)

    if (
      config &&
      !config.skipAuth &&
      !config._retried &&
      apiError.status === 401 &&
      apiError.code === 'TOKEN_EXPIRED'
    ) {
      const nextToken = await refreshAccessToken(scope)
      config._retried = true
      config.headers.Authorization = `Bearer ${nextToken}`
      return rawClient.request(config)
    }

    if (
      config &&
      !config.skipAuth &&
      (apiError.code === 'ACCOUNT_DISABLED' ||
        (apiError.status === 401 && apiError.code === 'UNAUTHORIZED'))
    ) {
      const hasSession = Boolean(useAuthStore.getState().sessions[scope])
      if (hasSession) {
        useAuthStore.getState().clearSession(scope)
        redirectToLogin(scope)
      }
    }

    return Promise.reject(apiError)
  },
)

export const http = {
  get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return rawClient.get(url, config) as Promise<T>
  },
  post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    return rawClient.post(url, data, config) as Promise<T>
  },
  put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    return rawClient.put(url, data, config) as Promise<T>
  },
  patch<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    return rawClient.patch(url, data, config) as Promise<T>
  },
  delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return rawClient.delete(url, config) as Promise<T>
  },
}

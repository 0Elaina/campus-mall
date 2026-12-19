import axios, {
  type AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios'
import { toast } from 'sonner'
import { ApiError, isApiError } from '@/lib/api-error'
import {
  loginPathFor,
  resolveSessionScope,
  syncSessionFromStorage,
  useAuthStore,
} from '@/stores/auth'
import type { AccountType, ApiResponse, AuthSession } from '@/types/api'

declare module 'axios' {
  interface AxiosRequestConfig {
    sessionScope?: AccountType
    skipAuth?: boolean
    _retried?: boolean
    _sessionEpoch?: number
    _sentAccessToken?: string
  }
}

const API_BASE_URL = '/api/v1'
const SUCCESS_CODE = 'SUCCESS'

const rawClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
})

interface RefreshTask {
  epoch: number
  promise: Promise<string>
}

const refreshTasks: Record<AccountType, RefreshTask | null> = {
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

function isAuthInvalidationError(err: ApiError): boolean {
  return (
    err.code === 'INVALID_REFRESH_TOKEN' ||
    err.code === 'ACCOUNT_DISABLED' ||
    (err.status === 401 && err.code === 'UNAUTHORIZED')
  )
}

function staleSessionError(): ApiError {
  return new ApiError(401, 'SESSION_CHANGED', '登录状态已变更, 请求已取消', [], true)
}

function isEpochActive(scope: AccountType, epoch: number): boolean {
  return useAuthStore.getState().sessionEpoch[scope] === epoch
}

function withRefreshLock<T>(
  scope: AccountType,
  task: () => Promise<T>,
): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request(`campus-mall:refresh:${scope}`, task)
  }
  return task()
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

function refreshAccessToken(
  scope: AccountType,
  startEpoch: number,
  failedAccessToken?: string,
): Promise<string> {
  const existing = refreshTasks[scope]
  if (existing && existing.epoch === startEpoch) {
    return existing.promise
  }

  const promise = withRefreshLock(scope, async () => {
    if (!isEpochActive(scope, startEpoch)) {
      throw staleSessionError()
    }

    const latest = syncSessionFromStorage(scope)
    if (!isEpochActive(scope, startEpoch)) {
      throw staleSessionError()
    }
    if (!latest?.refresh_token) {
      useAuthStore.getState().clearSession(scope)
      redirectToLogin(scope)
      throw new ApiError(401, 'TOKEN_EXPIRED', '登录已过期, 请重新登录', [], true)
    }
    if (failedAccessToken && latest.access_token !== failedAccessToken) {
      return latest.access_token
    }

    try {
      const res = await axios.post<ApiResponse<AuthSession>>(
        `${API_BASE_URL}/auth/refresh`,
        { refresh_token: latest.refresh_token },
        { timeout: 15_000 },
      )
      if (!isEpochActive(scope, startEpoch)) {
        throw staleSessionError()
      }
      const body = res.data
      if (body.code !== SUCCESS_CODE || !body.data) {
        throw new ApiError(res.status, body.code, body.message, body.errors)
      }
      if (
        body.data.account.account_type !== scope ||
        body.data.account.id !== latest.account.id
      ) {
        throw staleSessionError()
      }
      useAuthStore.getState().setSession(body.data)
      return body.data.access_token
    } catch (err: unknown) {
      if (isApiError(err) && err.code === 'SESSION_CHANGED') {
        throw err
      }
      if (!isEpochActive(scope, startEpoch)) {
        throw staleSessionError()
      }
      const apiErr = isApiError(err)
        ? err
        : axios.isAxiosError(err)
          ? toApiError(err)
          : new ApiError(0, 'UNKNOWN_ERROR', '发生未知错误, 请稍后重试')

      if (isAuthInvalidationError(apiErr)) {
        useAuthStore.getState().clearSession(scope)
        toast.error(
          apiErr.code === 'ACCOUNT_DISABLED'
            ? apiErr.message
            : '登录已过期, 请重新登录',
        )
        redirectToLogin(scope)
        throw new ApiError(
          apiErr.status,
          apiErr.code,
          apiErr.message,
          apiErr.errors,
          true,
        )
      }
      throw apiErr
    }
  }).finally(() => {
    if (refreshTasks[scope]?.promise === promise) {
      refreshTasks[scope] = null
    }
  })

  refreshTasks[scope] = { epoch: startEpoch, promise }
  return promise
}

rawClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const scope = config.sessionScope ?? resolveSessionScope(config.url)
  config.sessionScope = scope
  if (config.skipAuth) {
    return config
  }
  const { sessions, sessionEpoch } = useAuthStore.getState()
  config._sessionEpoch = sessionEpoch[scope]
  const accessToken = sessions[scope]?.access_token
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
    config._sentAccessToken = accessToken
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

    if (config && !config.skipAuth && config._sessionEpoch !== undefined) {
      if (!isEpochActive(scope, config._sessionEpoch)) {
        return Promise.reject(staleSessionError())
      }
    }

    if (
      config &&
      !config.skipAuth &&
      !config._retried &&
      apiError.status === 401 &&
      apiError.code === 'TOKEN_EXPIRED'
    ) {
      const startEpoch =
        config._sessionEpoch ?? useAuthStore.getState().sessionEpoch[scope]
      const nextToken = await refreshAccessToken(
        scope,
        startEpoch,
        config._sentAccessToken,
      )
      if (!isEpochActive(scope, startEpoch)) {
        return Promise.reject(staleSessionError())
      }
      config._retried = true
      config._sentAccessToken = nextToken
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

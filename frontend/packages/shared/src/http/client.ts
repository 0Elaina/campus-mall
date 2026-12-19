import axios, {
  type AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios'
import { toast } from 'sonner'
import { ApiError, isApiError } from './api-error'
import type { AuthStore } from '../auth/auth-store'
import type { ApiResponse, AuthSession } from '../types/api'

declare module 'axios' {
  interface AxiosRequestConfig {
    skipAuth?: boolean
    _retried?: boolean
    _sessionEpoch?: number
    _sentAccessToken?: string
  }
}

const SUCCESS_CODE = 'SUCCESS'

export interface HttpClient {
  get<T>(url: string, config?: AxiosRequestConfig): Promise<T>
  post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  delete<T>(url: string, config?: AxiosRequestConfig): Promise<T>
  setUnauthorizedHandler(handler: (() => void) | null): void
}

export interface HttpClientOptions {
  authStore: AuthStore
  baseURL?: string
  timeout?: number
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

export function createHttpClient({
  authStore,
  baseURL = '/api/v1',
  timeout = 15_000,
}: HttpClientOptions): HttpClient {
  const rawClient = axios.create({ baseURL, timeout })
  const lockName = `campus-mall:refresh:${authStore.getState().accountType}`

  let unauthorizedHandler: (() => void) | null = null
  let refreshTask: { epoch: number; promise: Promise<string> } | null = null

  function isEpochActive(epoch: number): boolean {
    return authStore.getState().sessionEpoch === epoch
  }

  function redirectToLogin(): void {
    if (unauthorizedHandler) {
      unauthorizedHandler()
      return
    }
    if (typeof window !== 'undefined') {
      window.location.replace('/login')
    }
  }

  function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
      return navigator.locks.request(lockName, task)
    }
    return task()
  }

  function refreshAccessToken(
    startEpoch: number,
    failedAccessToken?: string,
  ): Promise<string> {
    if (refreshTask && refreshTask.epoch === startEpoch) {
      return refreshTask.promise
    }

    const promise = withRefreshLock(async () => {
      if (!isEpochActive(startEpoch)) {
        throw staleSessionError()
      }

      const latest = authStore.getState().syncFromStorage()
      if (!isEpochActive(startEpoch)) {
        throw staleSessionError()
      }
      if (!latest?.refresh_token) {
        authStore.getState().clearSession()
        redirectToLogin()
        throw new ApiError(401, 'TOKEN_EXPIRED', '登录已过期, 请重新登录', [], true)
      }
      if (failedAccessToken && latest.access_token !== failedAccessToken) {
        return latest.access_token
      }

      try {
        const res = await axios.post<ApiResponse<AuthSession>>(
          `${baseURL}/auth/refresh`,
          { refresh_token: latest.refresh_token },
          { timeout },
        )
        const currentAfterRefresh = authStore.getState().syncFromStorage()
        if (
          !isEpochActive(startEpoch) ||
          currentAfterRefresh?.refresh_token !== latest.refresh_token
        ) {
          throw staleSessionError()
        }
        const body = res.data
        if (body.code !== SUCCESS_CODE || !body.data) {
          throw new ApiError(res.status, body.code, body.message, body.errors)
        }
        if (
          body.data.account.account_type !== authStore.getState().accountType ||
          body.data.account.id !== latest.account.id
        ) {
          throw staleSessionError()
        }
        authStore.getState().setSession(body.data)
        return body.data.access_token
      } catch (err: unknown) {
        if (isApiError(err) && err.code === 'SESSION_CHANGED') {
          throw err
        }
        const currentOnError = authStore.getState().syncFromStorage()
        if (!isEpochActive(startEpoch)) {
          throw staleSessionError()
        }
        const apiErr = isApiError(err)
          ? err
          : axios.isAxiosError(err)
            ? toApiError(err)
            : new ApiError(0, 'UNKNOWN_ERROR', '发生未知错误, 请稍后重试')

        if (isAuthInvalidationError(apiErr)) {
          if (currentOnError?.refresh_token !== latest.refresh_token) {
            throw staleSessionError()
          }
          authStore.getState().clearSession()
          toast.error(
            apiErr.code === 'ACCOUNT_DISABLED'
              ? apiErr.message
              : '登录已过期, 请重新登录',
          )
          redirectToLogin()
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
      if (refreshTask?.promise === promise) {
        refreshTask = null
      }
    })

    refreshTask = { epoch: startEpoch, promise }
    return promise
  }

  rawClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    if (config.skipAuth) {
      return config
    }
    const { session, sessionEpoch } = authStore.getState()
    config._sessionEpoch = sessionEpoch
    if (session?.access_token) {
      config.headers.Authorization = `Bearer ${session.access_token}`
      config._sentAccessToken = session.access_token
    }
    return config
  })

  rawClient.interceptors.response.use(
    (response) => {
      const config = response.config
      if (config && !config.skipAuth && config._sessionEpoch !== undefined) {
        if (!isEpochActive(config._sessionEpoch)) {
          return Promise.reject(staleSessionError())
        }
      }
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
      const apiError = toApiError(error)

      if (config && !config.skipAuth && config._sessionEpoch !== undefined) {
        if (!isEpochActive(config._sessionEpoch)) {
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
        const startEpoch = config._sessionEpoch ?? authStore.getState().sessionEpoch
        const nextToken = await refreshAccessToken(
          startEpoch,
          config._sentAccessToken,
        )
        if (!isEpochActive(startEpoch)) {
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
        if (authStore.getState().session) {
          authStore.getState().clearSession()
          redirectToLogin()
        }
      }

      return Promise.reject(apiError)
    },
  )

  return {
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
    setUnauthorizedHandler(handler: (() => void) | null): void {
      unauthorizedHandler = handler
    },
  }
}

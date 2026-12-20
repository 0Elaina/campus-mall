import axios, {
  type AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios'
import { toast } from 'sonner'
import {
  assertSameSession,
  createSessionChangedError,
  isSameSession,
  type SessionIdentity,
} from '../auth/auth-session'
import type { AuthStore } from '../auth/auth-store'
import type { ApiResponse, AuthSession } from '../types/api'
import { ApiError, isApiError } from './api-error'

declare module 'axios' {
  interface AxiosRequestConfig {
    skipAuth?: boolean
    expectedSession?: SessionIdentity
    _retried?: boolean
    _sessionIdentity?: SessionIdentity
  }
}

const SUCCESS_CODE = 'SUCCESS'

export interface HttpClient {
  get<T>(url: string, config?: AxiosRequestConfig): Promise<T>
  post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  delete<T>(url: string, config?: AxiosRequestConfig): Promise<T>
  waitForPendingRefresh(): Promise<void>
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
  let unauthorizedHandler: (() => void) | null = null
  let refreshPromise: Promise<string> | null = null
  let refreshSession: SessionIdentity | undefined

  function redirectToLogin(): void {
    if (unauthorizedHandler) {
      unauthorizedHandler()
      return
    }
    if (typeof window !== 'undefined') {
      window.location.replace('/login')
    }
  }

  function refreshAccessToken(expectedSession?: SessionIdentity): Promise<string> {
    if (
      refreshPromise &&
      refreshSession?.accountId === expectedSession?.accountId &&
      refreshSession?.sessionKey === expectedSession?.sessionKey
    ) {
      return refreshPromise
    }

    const currentState = authStore.getState()
    const currentSession = currentState.session
    const refreshToken = currentSession?.refresh_token
    if (!refreshToken) {
      if (!expectedSession?.accountId) {
        currentState.clearSession()
        redirectToLogin()
      }
      return Promise.reject(
        new ApiError(401, 'TOKEN_EXPIRED', '登录已过期, 请重新登录', [], true),
      )
    }
    if (expectedSession && !isSameSession(authStore, expectedSession)) {
      return Promise.reject(createSessionChangedError())
    }

    const task = axios
      .post<ApiResponse<AuthSession>>(
        `${baseURL}/auth/refresh`,
        { refresh_token: refreshToken },
        { timeout },
      )
      .then((res) => {
        const body = res.data
        if (body.code !== SUCCESS_CODE || !body.data) {
          throw new ApiError(res.status, body.code, body.message, body.errors)
        }
        if (authStore.getState().session?.refresh_token !== refreshToken) {
          throw createSessionChangedError()
        }
        authStore.getState().setSession(body.data, { preserveKey: true })
        return body.data.access_token
      })
      .catch((err: unknown) => {
        if (isApiError(err) && err.code === 'SESSION_CHANGED') {
          throw err
        }
        if (authStore.getState().session?.refresh_token !== refreshToken) {
          throw createSessionChangedError()
        }
        const apiErr = isApiError(err)
          ? err
          : axios.isAxiosError(err)
            ? toApiError(err)
            : new ApiError(0, 'UNKNOWN_ERROR', '发生未知错误, 请稍后重试')

        if (isAuthInvalidationError(apiErr)) {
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
      })
      .finally(() => {
        if (refreshPromise === task) {
          refreshPromise = null
          refreshSession = undefined
        }
      })

    refreshSession = expectedSession
    refreshPromise = task
    return task
  }

  rawClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    if (config.skipAuth) {
      return config
    }
    if (config.expectedSession) {
      assertSameSession(authStore, config.expectedSession)
    }
    const state = authStore.getState()
    const session = state.session
    if (session?.access_token) {
      config.headers.Authorization = `Bearer ${session.access_token}`
      config._sessionIdentity = {
        accountId: session.account.id,
        sessionKey: state.sessionKey,
      }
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
      const apiError = toApiError(error)
      const current = authStore.getState().session

      if (
        config &&
        !config.skipAuth &&
        config._sessionIdentity &&
        !isSameSession(authStore, config._sessionIdentity)
      ) {
        return Promise.reject(createSessionChangedError())
      }

      if (
        config &&
        !config.skipAuth &&
        !config._retried &&
        apiError.status === 401 &&
        apiError.code === 'TOKEN_EXPIRED'
      ) {
        const nextToken =
          current?.access_token &&
          config.headers.Authorization !== `Bearer ${current.access_token}`
            ? current.access_token
            : await refreshAccessToken(config._sessionIdentity)
        if (
          config._sessionIdentity &&
          !isSameSession(authStore, config._sessionIdentity)
        ) {
          return Promise.reject(createSessionChangedError())
        }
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
    async waitForPendingRefresh(): Promise<void> {
      if (refreshPromise) {
        await refreshPromise.catch(() => undefined)
      }
    },
    setUnauthorizedHandler(handler: (() => void) | null): void {
      unauthorizedHandler = handler
    },
  }
}

import { isApiError } from '../http/api-error'
import { newIdempotencyKey } from './format'

export interface PendingIdempotentIntent<TPayload = unknown> {
  fingerprint: string
  key: string
  payload: TPayload
  createdAt: number
}

const STORAGE_PREFIX = 'campus-mall:idempotency:'
const memoryStore = new Map<string, PendingIdempotentIntent>()
const listeners = new Map<string, Set<() => void>>()

function notifyScope(scopeKey: string): void {
  const scopeListeners = listeners.get(scopeKey)
  if (!scopeListeners) {
    return
  }
  for (const listener of scopeListeners) {
    listener()
  }
}

function readFromStorage<TPayload>(
  scopeKey: string,
): PendingIdempotentIntent<TPayload> | null {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    const raw = window.sessionStorage.getItem(`${STORAGE_PREFIX}${scopeKey}`)
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as PendingIdempotentIntent<TPayload>
    if (
      parsed &&
      typeof parsed.key === 'string' &&
      typeof parsed.fingerprint === 'string'
    ) {
      return parsed
    }
  } catch {
    return null
  }
  return null
}

function writeToStorage(
  scopeKey: string,
  intent: PendingIdempotentIntent | null,
): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    const storageKey = `${STORAGE_PREFIX}${scopeKey}`
    if (intent) {
      window.sessionStorage.setItem(storageKey, JSON.stringify(intent))
    } else {
      window.sessionStorage.removeItem(storageKey)
    }
  } catch {
    // 忽略存储不可用场景，仍保留内存态幂等记录
  }
}

function isAuthLikeError(err: unknown): boolean {
  if (!isApiError(err)) {
    return false
  }
  return (
    err.status === 401 ||
    err.code === 'SESSION_CHANGED' ||
    err.code === 'ACCOUNT_DISABLED' ||
    err.code === 'INVALID_REFRESH_TOKEN' ||
    err.code === 'TOKEN_EXPIRED' ||
    err.code === 'UNAUTHORIZED'
  )
}

/** 判断错误结果是否不明确（服务端可能已落账），不明确时须保留原幂等键 */
export function isAmbiguousMutationError(err: unknown): boolean {
  if (!isApiError(err)) {
    return true
  }
  if (err.code === 'SESSION_CHANGED') {
    return false
  }
  return (
    err.status === 0 ||
    err.status >= 500 ||
    err.code === 'TIMEOUT' ||
    err.code === 'NETWORK_ERROR'
  )
}

/**
 * 判定请求失败后是否可以安全清除幂等意图。
 * 认证失效或结果不明确时必须保留原键；重试既有意图仅在成功确认后（或用户显式放弃）结束。
 */
export function shouldClearIdempotentIntent(
  err: unknown,
  isRetry: boolean,
): boolean {
  if (!isApiError(err)) {
    return false
  }
  if (isAmbiguousMutationError(err) || isAuthLikeError(err)) {
    return false
  }
  if (isRetry) {
    return false
  }
  return err.status >= 400 && err.status < 500
}

export const idempotentIntentStore = {
  /** 返回稳定引用，供 React useSyncExternalStore 直接订阅 */
  get<TPayload>(scopeKey: string): PendingIdempotentIntent<TPayload> | null {
    if (!scopeKey) {
      return null
    }
    const cached = memoryStore.get(scopeKey)
    if (cached) {
      return cached as PendingIdempotentIntent<TPayload>
    }
    const stored = readFromStorage<TPayload>(scopeKey)
    if (stored) {
      memoryStore.set(scopeKey, stored)
    }
    return stored
  },

  subscribe(scopeKey: string, listener: () => void): () => void {
    if (!scopeKey) {
      return () => undefined
    }
    let scopeListeners = listeners.get(scopeKey)
    if (!scopeListeners) {
      scopeListeners = new Set()
      listeners.set(scopeKey, scopeListeners)
    }
    scopeListeners.add(listener)
    return () => {
      scopeListeners?.delete(listener)
      if (scopeListeners && scopeListeners.size === 0) {
        listeners.delete(scopeKey)
      }
    }
  },

  /** 为新操作创建或复用同参数意图；重试场景应直接使用已有意图键而非调用本方法 */
  acquire<TPayload>(
    scopeKey: string,
    fingerprint: string,
    payload: TPayload,
  ): PendingIdempotentIntent<TPayload> {
    const existing = this.get<TPayload>(scopeKey)
    if (existing && existing.fingerprint === fingerprint) {
      return existing
    }
    const next: PendingIdempotentIntent<TPayload> = {
      fingerprint,
      key: newIdempotencyKey(),
      payload,
      createdAt: Date.now(),
    }
    memoryStore.set(scopeKey, next)
    writeToStorage(scopeKey, next)
    notifyScope(scopeKey)
    return next
  },

  /** 清理指定作用域的幂等意图；传入 expectedKey 时仅在键匹配时移除 */
  clear(scopeKey: string, expectedKey?: string): void {
    if (!scopeKey) {
      return
    }
    const current = this.get(scopeKey)
    if (!current) {
      return
    }
    if (expectedKey !== undefined && current.key !== expectedKey) {
      return
    }
    memoryStore.delete(scopeKey)
    writeToStorage(scopeKey, null)
    notifyScope(scopeKey)
  },
}

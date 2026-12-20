import { isApiError } from '../http/api-error'
import { newIdempotencyKey } from './format'

export interface PendingIdempotentIntent<TPayload = unknown> {
  fingerprint: string
  key: string
  payload: TPayload
  createdAt: number
}

const STORAGE_PREFIX = 'campus-mall:idempotency:'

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

const memoryStore = new Map<string, PendingIdempotentIntent>()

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

export const idempotentIntentStore = {
  get<TPayload>(scopeKey: string): PendingIdempotentIntent<TPayload> | null {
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

  /** 获取或创建幂等键；若存在未确认的相同参数意图则强制复用原键 */
  acquire<TPayload>(
    scopeKey: string,
    fingerprint: string,
    payload: TPayload,
  ): string {
    const existing = this.get<TPayload>(scopeKey)
    if (existing && existing.fingerprint === fingerprint) {
      return existing.key
    }
    const next: PendingIdempotentIntent<TPayload> = {
      fingerprint,
      key: newIdempotencyKey(),
      payload,
      createdAt: Date.now(),
    }
    memoryStore.set(scopeKey, next)
    writeToStorage(scopeKey, next)
    return next.key
  },

  clear(scopeKey: string): void {
    memoryStore.delete(scopeKey)
    writeToStorage(scopeKey, null)
  },

  clearAll(): void {
    memoryStore.clear()
    if (typeof window === 'undefined') {
      return
    }
    try {
      const keysToRemove: string[] = []
      for (let i = 0; i < window.sessionStorage.length; i += 1) {
        const key = window.sessionStorage.key(i)
        if (key?.startsWith(STORAGE_PREFIX)) {
          keysToRemove.push(key)
        }
      }
      for (const key of keysToRemove) {
        window.sessionStorage.removeItem(key)
      }
    } catch {
      // 忽略存储不可用场景
    }
  },
}

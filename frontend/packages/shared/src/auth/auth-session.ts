import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { ApiError } from '../http/api-error'
import type { Account, AuthSession } from '../types/api'
import type { AuthStore } from './auth-store'

export interface SessionIdentity {
  accountId: string | undefined
  sessionKey: string | null
}

export interface SessionRequestOptions {
  expectedSession?: SessionIdentity
}

/** 构造静默的会话变更错误，避免切换账号后弹出误导性提示 */
export function createSessionChangedError(): ApiError {
  return new ApiError(401, 'SESSION_CHANGED', '登录状态已变更', [], true)
}

/** 仅在当前未登录时写入新会话，防止迟到的认证响应覆盖已有身份 */
export function applyAuthSessionIfSignedOut(
  store: AuthStore,
  session: AuthSession,
): boolean {
  if (store.getState().session) {
    return false
  }
  store.getState().setSession(session)
  return true
}

/** 记录请求发起时的会话快照，供异步回调核对身份一致性 */
export function captureSessionIdentity(store: AuthStore): SessionIdentity {
  const state = store.getState()
  return {
    accountId: state.session?.account.id,
    sessionKey: state.sessionKey,
  }
}

/** 判断当前会话是否仍与发起请求时的快照一致 */
export function isSameSession(
  store: AuthStore,
  started: SessionIdentity,
): boolean {
  const current = store.getState()
  return (
    current.session?.account.id === started.accountId &&
    current.sessionKey === started.sessionKey
  )
}

/** 断言当前会话未发生变化，否则抛出静默会话变更错误 */
export function assertSameSession(
  store: AuthStore,
  started: SessionIdentity,
): void {
  if (!isSameSession(store, started)) {
    throw createSessionChangedError()
  }
}

/** 同步更新 Zustand 会话与账号查询缓存，防止结构共享导致旧资料回写 */
export function syncAccountProfile(
  store: AuthStore,
  queryClient: QueryClient,
  meQueryKey: QueryKey,
  updated: Account,
  patch: Partial<Pick<Account, 'nickname' | 'avatar_path'>>,
): void {
  store.getState().patchAccount(updated.id, patch)
  queryClient.setQueryData<Account>([...meQueryKey, updated.id], (prev) =>
    prev ? { ...prev, ...patch } : { ...updated, ...patch },
  )
}

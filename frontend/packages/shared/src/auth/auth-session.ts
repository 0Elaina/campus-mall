import type { QueryClient, QueryKey } from '@tanstack/react-query'
import type { Account, AuthSession } from '../types/api'
import type { AuthStore } from './auth-store'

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

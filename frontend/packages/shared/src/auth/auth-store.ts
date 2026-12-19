import { create, type StoreApi, type UseBoundStore } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Account, AccountType, AuthSession } from '../types/api'
import { newIdempotencyKey } from '../utils/format'

export interface AuthState {
  accountType: AccountType
  session: AuthSession | null
  sessionKey: string | null
  setSession: (session: AuthSession, options?: { preserveKey?: boolean }) => void
  updateAccount: (account: Account) => void
  patchAccount: (
    accountId: string,
    patch: Partial<Pick<Account, 'nickname' | 'avatar_path'>>,
  ) => void
  clearSession: () => void
}

export type AuthStore = UseBoundStore<StoreApi<AuthState>>

export function createAuthStore(accountType: AccountType): AuthStore {
  return create<AuthState>()(
    persist(
      (set) => ({
        accountType,
        session: null,
        sessionKey: null,
        setSession: (session, options) => {
          if (session.account.account_type !== accountType) {
            return
          }
          set((state) => ({
            session,
            sessionKey: options?.preserveKey
              ? state.sessionKey
              : newIdempotencyKey(),
          }))
        },
        updateAccount: (account) => {
          set((state) => {
            if (
              !state.session ||
              account.account_type !== accountType ||
              state.session.account.id !== account.id
            ) {
              return state
            }
            return { session: { ...state.session, account } }
          })
        },
        patchAccount: (accountId, patch) => {
          set((state) => {
            if (
              !state.session ||
              state.session.account.account_type !== accountType ||
              state.session.account.id !== accountId
            ) {
              return state
            }
            return {
              session: {
                ...state.session,
                account: { ...state.session.account, ...patch },
              },
            }
          })
        },
        clearSession: () => set({ session: null, sessionKey: null }),
      }),
      {
        name: `campus-mall:session:${accountType}`,
        partialize: (state) => ({
          session: state.session,
          sessionKey: state.sessionKey,
        }),
      },
    ),
  )
}

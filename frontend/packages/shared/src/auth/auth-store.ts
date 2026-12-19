import { create, type StoreApi, type UseBoundStore } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Account, AccountType, AuthSession } from '../types/api'

export interface AuthState {
  accountType: AccountType
  session: AuthSession | null
  setSession: (session: AuthSession) => void
  updateAccount: (account: Account) => void
  clearSession: () => void
}

export type AuthStore = UseBoundStore<StoreApi<AuthState>>

export function createAuthStore(accountType: AccountType): AuthStore {
  return create<AuthState>()(
    persist(
      (set) => ({
        accountType,
        session: null,
        setSession: (session) => {
          if (session.account.account_type !== accountType) {
            return
          }
          set({ session })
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
        clearSession: () => set({ session: null }),
      }),
      {
        name: `campus-mall:session:${accountType}`,
        partialize: (state) => ({ session: state.session }),
      },
    ),
  )
}

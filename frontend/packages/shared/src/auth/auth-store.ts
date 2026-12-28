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

interface PersistedAuthState {
  session: AuthSession | null
  sessionKey: string | null
}

function migratePersistedAuthState(persistedState: unknown): PersistedAuthState {
  const state = (persistedState ?? {}) as Partial<PersistedAuthState>
  const session = state.session
  if (!session) {
    return { session: null, sessionKey: state.sessionKey ?? null }
  }
  const account = session.account as Account & { auth_methods?: unknown }
  if (Array.isArray(account.auth_methods)) {
    return { ...state, session, sessionKey: state.sessionKey ?? null }
  }
  return {
    ...state,
    sessionKey: state.sessionKey ?? null,
    session: {
      ...session,
      account: { ...account, auth_methods: ['password'] },
    },
  }
}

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
        version: 1,
        migrate: (persistedState) => migratePersistedAuthState(persistedState),
        partialize: (state) => ({
          session: state.session,
          sessionKey: state.sessionKey,
        }),
      },
    ),
  )
}

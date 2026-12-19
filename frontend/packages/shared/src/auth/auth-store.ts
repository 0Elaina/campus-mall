import { create, type StoreApi, type UseBoundStore } from 'zustand'
import type { Account, AccountType, AuthSession } from '../types/api'

export interface AuthState {
  accountType: AccountType
  session: AuthSession | null
  sessionEpoch: number
  setSession: (session: AuthSession) => void
  updateAccount: (account: Account) => void
  clearSession: () => void
  syncFromStorage: () => AuthSession | null
  setSessionResetHandler: (handler: (() => void) | null) => void
}

export type AuthStore = UseBoundStore<StoreApi<AuthState>>

function readSession(
  storageKey: string,
  accountType: AccountType,
): AuthSession | null {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as Partial<AuthSession>
    if (
      !parsed.access_token ||
      !parsed.refresh_token ||
      parsed.account?.account_type !== accountType
    ) {
      window.localStorage.removeItem(storageKey)
      return null
    }
    return parsed as AuthSession
  } catch {
    return null
  }
}

function writeSession(storageKey: string, session: AuthSession | null): void {
  if (typeof window === 'undefined') {
    return
  }
  if (!session) {
    window.localStorage.removeItem(storageKey)
    return
  }
  window.localStorage.setItem(storageKey, JSON.stringify(session))
}

export function createAuthStore(accountType: AccountType): AuthStore {
  const storageKey = `campus-mall:session:${accountType}`
  let resetHandler: (() => void) | null = null

  const store = create<AuthState>()((set, get) => ({
    accountType,
    session: readSession(storageKey, accountType),
    sessionEpoch: 0,
    setSession: (session) => {
      if (session.account.account_type !== accountType) {
        return
      }
      const prev = get().session
      const switched = prev?.account.id !== session.account.id
      writeSession(storageKey, session)
      set((state) => ({
        session,
        sessionEpoch: switched ? state.sessionEpoch + 1 : state.sessionEpoch,
      }))
      if (switched) {
        resetHandler?.()
      }
    },
    updateAccount: (account) => {
      set((state) => {
        const current = state.session
        if (
          !current ||
          account.account_type !== accountType ||
          current.account.id !== account.id
        ) {
          return state
        }
        const next: AuthSession = { ...current, account }
        writeSession(storageKey, next)
        return { session: next }
      })
    },
    clearSession: () => {
      const prev = get().session
      writeSession(storageKey, null)
      set((state) => ({
        session: null,
        sessionEpoch: prev ? state.sessionEpoch + 1 : state.sessionEpoch,
      }))
      if (prev) {
        resetHandler?.()
      }
    },
    syncFromStorage: () => {
      const next = readSession(storageKey, accountType)
      const prev = get().session
      const switched = prev?.account.id !== next?.account.id
      if (
        switched ||
        prev?.access_token !== next?.access_token ||
        prev?.refresh_token !== next?.refresh_token ||
        prev?.account.nickname !== next?.account.nickname ||
        prev?.account.avatar_path !== next?.account.avatar_path ||
        prev?.account.status !== next?.account.status
      ) {
        set((state) => ({
          session: next,
          sessionEpoch: switched ? state.sessionEpoch + 1 : state.sessionEpoch,
        }))
        if (switched) {
          resetHandler?.()
        }
      }
      return next
    },
    setSessionResetHandler: (handler) => {
      resetHandler = handler
    },
  }))

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
      if (event.key === null || event.key === storageKey) {
        store.getState().syncFromStorage()
      }
    })
  }

  return store
}

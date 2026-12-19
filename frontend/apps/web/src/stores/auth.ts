import { create } from 'zustand'
import type { Account, AccountType, AuthSession } from '@/types/api'

const STORAGE_KEYS: Record<AccountType, string> = {
  USER: 'campus-mall:session:USER',
  ADMIN: 'campus-mall:session:ADMIN',
}

function readSession(scope: AccountType): AuthSession | null {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS[scope])
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as Partial<AuthSession>
    if (
      !parsed.access_token ||
      !parsed.refresh_token ||
      parsed.account?.account_type !== scope
    ) {
      window.localStorage.removeItem(STORAGE_KEYS[scope])
      return null
    }
    return parsed as AuthSession
  } catch {
    return null
  }
}

function writeSession(scope: AccountType, session: AuthSession | null): void {
  if (typeof window === 'undefined') {
    return
  }
  if (!session) {
    window.localStorage.removeItem(STORAGE_KEYS[scope])
    return
  }
  window.localStorage.setItem(STORAGE_KEYS[scope], JSON.stringify(session))
}

interface AuthState {
  sessions: Record<AccountType, AuthSession | null>
  setSession: (session: AuthSession) => void
  updateAccount: (account: Account) => void
  clearSession: (scope: AccountType) => void
}

export const useAuthStore = create<AuthState>()((set) => ({
  sessions: {
    USER: readSession('USER'),
    ADMIN: readSession('ADMIN'),
  },
  setSession: (session) => {
    const scope = session.account.account_type
    writeSession(scope, session)
    set((state) => ({
      sessions: {
        ...state.sessions,
        [scope]: session,
      },
    }))
  },
  updateAccount: (account) => {
    const scope = account.account_type
    set((state) => {
      const current = state.sessions[scope]
      if (!current) {
        return state
      }
      const next: AuthSession = { ...current, account }
      writeSession(scope, next)
      return {
        sessions: {
          ...state.sessions,
          [scope]: next,
        },
      }
    })
  },
  clearSession: (scope) => {
    writeSession(scope, null)
    set((state) => ({
      sessions: {
        ...state.sessions,
        [scope]: null,
      },
    }))
  },
}))

export function isAdminPath(pathname: string): boolean {
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname.startsWith('/admin?')
  )
}

export function resolveSessionScope(url?: string): AccountType {
  if (url && isAdminPath(url)) {
    return 'ADMIN'
  }
  if (typeof window !== 'undefined' && isAdminPath(window.location.pathname)) {
    return 'ADMIN'
  }
  return 'USER'
}

export function loginPathFor(scope: AccountType): string {
  return scope === 'ADMIN' ? '/admin/login' : '/login'
}

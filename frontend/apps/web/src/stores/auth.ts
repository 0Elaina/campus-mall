import { create } from 'zustand'
import type { Account, AccountType, AuthSession } from '@/types/api'

const STORAGE_KEYS: Record<AccountType, string> = {
  USER: 'campus-mall:session:USER',
  ADMIN: 'campus-mall:session:ADMIN',
}

let sessionResetHandler: ((scope: AccountType) => void) | null = null

export function setSessionResetHandler(
  handler: (scope: AccountType) => void,
): void {
  sessionResetHandler = handler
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
  sessionEpoch: Record<AccountType, number>
  setSession: (session: AuthSession) => void
  updateAccount: (account: Account) => void
  clearSession: (scope: AccountType) => void
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  sessions: {
    USER: readSession('USER'),
    ADMIN: readSession('ADMIN'),
  },
  sessionEpoch: {
    USER: 0,
    ADMIN: 0,
  },
  setSession: (session) => {
    const scope = session.account.account_type
    const prev = get().sessions[scope]
    const switched = prev?.account.id !== session.account.id
    writeSession(scope, session)
    set((state) => ({
      sessions: {
        ...state.sessions,
        [scope]: session,
      },
      sessionEpoch: switched
        ? { ...state.sessionEpoch, [scope]: state.sessionEpoch[scope] + 1 }
        : state.sessionEpoch,
    }))
    if (switched) {
      sessionResetHandler?.(scope)
    }
  },
  updateAccount: (account) => {
    const scope = account.account_type
    set((state) => {
      const current = state.sessions[scope]
      if (!current || current.account.id !== account.id) {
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
    const prev = get().sessions[scope]
    writeSession(scope, null)
    set((state) => ({
      sessions: {
        ...state.sessions,
        [scope]: null,
      },
      sessionEpoch: prev
        ? { ...state.sessionEpoch, [scope]: state.sessionEpoch[scope] + 1 }
        : state.sessionEpoch,
    }))
    if (prev) {
      sessionResetHandler?.(scope)
    }
  },
}))

export function syncSessionFromStorage(scope: AccountType): AuthSession | null {
  const next = readSession(scope)
  const prev = useAuthStore.getState().sessions[scope]
  const switched = prev?.account.id !== next?.account.id

  if (
    switched ||
    prev?.access_token !== next?.access_token ||
    prev?.refresh_token !== next?.refresh_token ||
    prev?.account.nickname !== next?.account.nickname ||
    prev?.account.avatar_path !== next?.account.avatar_path ||
    prev?.account.status !== next?.account.status
  ) {
    useAuthStore.setState((state) => ({
      sessions: {
        ...state.sessions,
        [scope]: next,
      },
      sessionEpoch: switched
        ? { ...state.sessionEpoch, [scope]: state.sessionEpoch[scope] + 1 }
        : state.sessionEpoch,
    }))
    if (switched) {
      sessionResetHandler?.(scope)
    }
  }
  return next
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === null) {
      syncSessionFromStorage('USER')
      syncSessionFromStorage('ADMIN')
      return
    }
    if (event.key === STORAGE_KEYS.USER) {
      syncSessionFromStorage('USER')
    } else if (event.key === STORAGE_KEYS.ADMIN) {
      syncSessionFromStorage('ADMIN')
    }
  })
}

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

import { Navigate, Outlet, useLocation } from 'react-router'
import { loginPathFor, useAuthStore } from '@/stores/auth'
import type { AccountType } from '@/types/api'

interface RequireAuthProps {
  accountType: AccountType
}

export function RequireAuth({ accountType }: RequireAuthProps) {
  const location = useLocation()
  const session = useAuthStore((state) => state.sessions[accountType])

  if (!session) {
    return (
      <Navigate
        to={loginPathFor(accountType)}
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return <Outlet />
}

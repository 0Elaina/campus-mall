import { resolveSafeRedirect } from '@campus-mall/shared'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuthStore } from '@/lib/runtime'

export function RequireAuth() {
  const location = useLocation()
  const session = useAuthStore((state) => state.session)

  if (!session) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return <Outlet />
}

export function GuestOnly() {
  const location = useLocation()
  const session = useAuthStore((state) => state.session)

  if (session) {
    const state = location.state as { from?: unknown } | null
    return <Navigate to={resolveSafeRedirect(state?.from, '/')} replace />
  }

  return <Outlet />
}

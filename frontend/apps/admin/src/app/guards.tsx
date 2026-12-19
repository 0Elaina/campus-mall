import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuthStore } from '@/app/runtime'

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

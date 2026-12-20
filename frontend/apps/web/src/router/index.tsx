import { createBrowserRouter } from 'react-router'
import { ProfilePage } from '@/features/account/pages/ProfilePage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { RegisterPage } from '@/features/auth/pages/RegisterPage'
import { CustomerShell } from '@/features/layout/components/CustomerShell'
import { HomePage } from '@/features/store/pages/HomePage'
import { GuestOnly, RequireAuth } from '@/router/guards'
import { NotFoundPage } from '@/router/NotFoundPage'

export const router = createBrowserRouter([
  {
    element: <GuestOnly />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
    ],
  },
  {
    element: <CustomerShell />,
    children: [
      { path: '/', element: <HomePage /> },
      {
        element: <RequireAuth />,
        children: [{ path: '/profile', element: <ProfilePage /> }],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])

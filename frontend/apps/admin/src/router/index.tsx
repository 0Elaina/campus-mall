import { createBrowserRouter } from 'react-router'
import { SettingsPage } from '@/features/account/pages/SettingsPage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { AdminShell } from '@/features/layout/components/AdminShell'
import { WorkspacePage } from '@/features/workspace/pages/WorkspacePage'
import { GuestOnly, RequireAuth } from '@/router/guards'
import { NotFoundPage } from '@/router/NotFoundPage'

export const router = createBrowserRouter([
  {
    element: <GuestOnly />,
    children: [{ path: '/login', element: <LoginPage /> }],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AdminShell />,
        children: [
          { path: '/', element: <WorkspacePage /> },
          { path: '/settings', element: <SettingsPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])

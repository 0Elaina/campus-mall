import { Button } from '@campus-mall/ui/components/button'
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@campus-mall/ui/components/card'
import { createBrowserRouter, Link } from 'react-router'
import { SettingsPage } from '@/features/account/pages/SettingsPage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { AdminShell } from '@/features/layout/components/AdminShell'
import { WorkspacePage } from '@/features/workspace/pages/WorkspacePage'
import { GuestOnly, RequireAuth } from '@/router/guards'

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
  {
    path: '*',
    element: (
      <main className="canvas-paper flex min-h-screen items-center justify-center p-6">
        <Card className="surface-card w-full max-w-sm rounded-3xl text-center">
          <CardHeader className="space-y-2">
            <p className="eyebrow">Not Found</p>
            <CardTitle className="tabular-num text-4xl font-semibold">
              404
            </CardTitle>
            <CardDescription>没有找到你访问的页面</CardDescription>
          </CardHeader>
          <CardFooter className="justify-center">
            <Button asChild size="sm" className="pressable rounded-full px-5">
              <Link to="/">返回工作台</Link>
            </Button>
          </CardFooter>
        </Card>
      </main>
    ),
  },
])

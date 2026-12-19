import { Button } from '@campus-mall/ui/components/button'
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@campus-mall/ui/components/card'
import { createBrowserRouter, Link } from 'react-router'
import { ProfilePage } from '@/features/account/pages/ProfilePage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { RegisterPage } from '@/features/auth/pages/RegisterPage'
import { CustomerShell } from '@/features/layout/components/CustomerShell'
import { HomePage } from '@/features/store/pages/HomePage'
import { GuestOnly, RequireAuth } from '@/router/guards'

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
              <Link to="/">返回首页</Link>
            </Button>
          </CardFooter>
        </Card>
      </main>
    ),
  },
])

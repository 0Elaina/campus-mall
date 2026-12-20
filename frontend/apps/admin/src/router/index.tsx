import { Button } from '@campus-mall/ui/components/button'
import { PrismScene } from '@campus-mall/ui/components/prism-scene'
import { ArrowLeft } from 'lucide-react'
import { createBrowserRouter, Link } from 'react-router'
import { SettingsPage } from '@/features/account/pages/SettingsPage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { AdminShell } from '@/features/layout/components/AdminShell'
import { WorkspacePage } from '@/features/workspace/pages/WorkspacePage'
import { GuestOnly, RequireAuth } from '@/router/guards'

function NotFoundPage() {
  return (
    <main className="prism-canvas-admin flex min-h-screen items-center justify-center p-6">
      <section className="solid-panel w-full max-w-sm rounded-3xl p-8 text-center">
        <div className="mx-auto mb-3 h-28 w-28">
          <PrismScene variant="compact" />
        </div>
        <p className="font-mono-num text-xs font-medium tracking-[0.18em] text-primary">
          404
        </p>
        <h1 className="font-display mt-1.5 text-2xl font-bold text-foreground">
          页面不存在
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          请返回管理工作台继续操作
        </p>
        <Button
          asChild
          className="prism-primary-btn prism-glint mt-6 h-10 rounded-full border-0 px-6 text-sm"
        >
          <Link to="/">
            <ArrowLeft className="size-4" />
            返回工作台
          </Link>
        </Button>
      </section>
    </main>
  )
}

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

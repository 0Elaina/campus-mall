import { Button } from '@campus-mall/ui/components/button'
import { PrismScene } from '@campus-mall/ui/components/prism-scene'
import { ArrowLeft } from 'lucide-react'
import { createBrowserRouter, Link } from 'react-router'
import { ProfilePage } from '@/features/account/pages/ProfilePage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { RegisterPage } from '@/features/auth/pages/RegisterPage'
import { CustomerShell } from '@/features/layout/components/CustomerShell'
import { HomePage } from '@/features/store/pages/HomePage'
import { GuestOnly, RequireAuth } from '@/router/guards'

function NotFoundPage() {
  return (
    <main className="prism-canvas flex min-h-screen items-center justify-center p-6">
      <section className="glass-panel prism-edge relative z-10 w-full max-w-md overflow-hidden rounded-[2rem] p-8 text-center">
        <div className="mx-auto mb-4 h-36 w-36">
          <PrismScene variant="compact" />
        </div>
        <p className="font-mono-num text-xs font-medium tracking-[0.2em] text-primary">
          ERROR 404
        </p>
        <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-foreground">
          页面走丢了
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          你访问的地址不存在或已迁移，返回大厅继续逛逛
        </p>
        <Button
          asChild
          className="prism-primary-btn prism-glint mt-7 h-11 rounded-full border-0 px-7 font-medium"
        >
          <Link to="/">
            <ArrowLeft className="size-4" />
            返回首页
          </Link>
        </Button>
      </section>
    </main>
  )
}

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

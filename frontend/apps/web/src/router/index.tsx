import { createBrowserRouter } from 'react-router'
import { RequireAuth } from '@/router/guards'

export const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <main className="flex min-h-screen flex-col items-center justify-center gap-2 p-6 text-center">
        <h1 className="text-2xl font-semibold">Campus Mall</h1>
        <p className="text-sm text-neutral-500">C 端商城首页占位</p>
      </main>
    ),
  },
  {
    path: '/login',
    element: (
      <main className="flex min-h-screen flex-col items-center justify-center gap-2 p-6 text-center">
        <h1 className="text-2xl font-semibold">登录</h1>
        <p className="text-sm text-neutral-500">C 端账号登录页占位</p>
      </main>
    ),
  },
  {
    path: '/admin/login',
    element: (
      <main className="flex min-h-screen flex-col items-center justify-center gap-2 p-6 text-center">
        <h1 className="text-2xl font-semibold">管理端登录</h1>
        <p className="text-sm text-neutral-500">B 端管理登录页占位</p>
      </main>
    ),
  },
  {
    path: '/admin',
    element: <RequireAuth accountType="ADMIN" />,
    children: [
      {
        index: true,
        element: (
          <main className="flex min-h-screen flex-col items-center justify-center gap-2 p-6 text-center">
            <h1 className="text-2xl font-semibold">管理后台</h1>
            <p className="text-sm text-neutral-500">B 端工作台占位</p>
          </main>
        ),
      },
    ],
  },
  {
    path: '*',
    element: (
      <main className="flex min-h-screen flex-col items-center justify-center gap-2 p-6 text-center">
        <h1 className="text-2xl font-semibold">404</h1>
        <p className="text-sm text-neutral-500">页面不存在</p>
      </main>
    ),
  },
])

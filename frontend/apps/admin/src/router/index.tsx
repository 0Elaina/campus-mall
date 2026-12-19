import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@campus-mall/ui/components/card'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import { createBrowserRouter } from 'react-router'
import { RequireAuth } from '@/router/guards'

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <main className="canvas-paper flex min-h-screen items-center justify-center p-6">
        <Card className="surface-card w-full max-w-sm">
          <CardHeader>
            <div className="flex items-center justify-between">
              <span className="eyebrow">Console · Admin</span>
              <Badge variant="outline">B 端</Badge>
            </div>
            <CardTitle>管理后台登录</CardTitle>
            <CardDescription>使用管理员账号进入校园超市工作台</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="admin-user">用户名</Label>
              <Input id="admin-user" placeholder="管理员登录占位" disabled />
            </div>
            <Button className="w-full" disabled>
              登录页即将上线
            </Button>
          </CardContent>
        </Card>
      </main>
    ),
  },
  {
    path: '/',
    element: <RequireAuth />,
    children: [
      {
        index: true,
        element: (
          <main className="canvas-paper flex min-h-screen items-center justify-center p-6">
            <Card className="surface-card w-full max-w-md">
              <CardHeader>
                <span className="eyebrow">Workspace</span>
                <CardTitle>管理后台</CardTitle>
                <CardDescription>B 端工作台占位</CardDescription>
              </CardHeader>
            </Card>
          </main>
        ),
      },
    ],
  },
  {
    path: '*',
    element: (
      <main className="canvas-paper flex min-h-screen items-center justify-center p-6">
        <Card className="surface-card w-full max-w-sm text-center">
          <CardHeader>
            <CardTitle className="tabular-num text-3xl">404</CardTitle>
            <CardDescription>页面不存在</CardDescription>
          </CardHeader>
        </Card>
      </main>
    ),
  },
])

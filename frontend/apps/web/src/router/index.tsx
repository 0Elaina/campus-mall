import { Avatar, AvatarFallback } from '@campus-mall/ui/components/avatar'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@campus-mall/ui/components/card'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import { Separator } from '@campus-mall/ui/components/separator'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { createBrowserRouter } from 'react-router'

export const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <main className="canvas-paper flex min-h-screen items-center justify-center p-6">
        <div className="flex w-full max-w-md flex-col gap-5">
          <div className="surface-glass flex items-center justify-between rounded-full px-4 py-2">
            <span className="eyebrow">Campus Mall · 01</span>
            <Badge className="bg-primary-soft text-primary">营业中</Badge>
          </div>
          <Card className="surface-card">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>校园便利店 · 主题预览</CardTitle>
                <Badge className="tabular-num bg-citrus-soft text-citrus-strong">
                  ¥12.50
                </Badge>
              </div>
              <CardDescription>
                日系暖白米纸底 + 抹茶绿主色 + 柑橘橙点缀，组件由官方 shadcn CLI 生成。
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarFallback className="bg-primary-soft text-primary">
                    CM
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-44" />
                </div>
              </div>
              <Separator />
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="preview-search">搜索商品</Label>
                <Input
                  id="preview-search"
                  placeholder="试试输入：抹茶拿铁、薯片..."
                />
              </div>
            </CardContent>
            <CardFooter className="justify-end gap-2">
              <Button variant="outline" size="sm">次要操作</Button>
              <Button size="sm" className="pressable">开始选购</Button>
            </CardFooter>
          </Card>
        </div>
      </main>
    ),
  },
  {
    path: '/login',
    element: (
      <main className="canvas-paper flex min-h-screen items-center justify-center p-6">
        <Card className="surface-card w-full max-w-sm">
          <CardHeader>
            <span className="eyebrow">Sign In</span>
            <CardTitle>登录 Campus Mall</CardTitle>
            <CardDescription>C 端账号登录页占位</CardDescription>
          </CardHeader>
        </Card>
      </main>
    ),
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

import {
  cn,
  formatDate,
  formatDateTime,
  getAccountInitials,
  resolveMediaUrl,
} from '@campus-mall/shared'
import { Avatar, AvatarFallback, AvatarImage } from '@campus-mall/ui/components/avatar'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@campus-mall/ui/components/card'
import { Separator } from '@campus-mall/ui/components/separator'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Clock,
  MapPin,
  Megaphone,
  Phone,
  Settings,
  Store,
} from 'lucide-react'
import { Link } from 'react-router'
import { useStoreInfo } from '@/features/store/queries'
import { useAuthStore } from '@/lib/runtime'

export function WorkspacePage() {
  const account = useAuthStore((state) => state.session?.account)
  const { data: store, isLoading, isError, refetch } = useStoreInfo()

  const isOpen = store?.status === 'OPEN'

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
      className="flex flex-col gap-6"
    >
      <div className="space-y-1.5">
        <p className="eyebrow text-primary">Overview · Workspace</p>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          你好，{account?.nickname || '管理员'}
        </h2>
        <p className="text-sm text-muted-foreground">
          这里是校园便利店管理控制台。商品、订单与经营统计模块将按分支逐步接入。
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.35fr_0.95fr]">
        <Card className="surface-card rounded-3xl">
          <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
            <div className="space-y-1">
              <p className="eyebrow">Store Status</p>
              <CardTitle className="text-lg">
                {store?.name || '门店基础信息'}
              </CardTitle>
              <CardDescription>来自当前公开店铺配置</CardDescription>
            </div>
            {store && (
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full border-transparent px-3 py-1 text-xs font-medium',
                  isOpen
                    ? 'bg-primary-soft text-primary'
                    : 'bg-secondary text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'mr-1.5 inline-block size-1.5 rounded-full',
                    isOpen ? 'bg-primary' : 'bg-muted-foreground/70',
                  )}
                />
                {isOpen ? '营业中' : '已打烊'}
              </Badge>
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            {isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-5 w-1/2" />
              </div>
            ) : isError ? (
              <div className="space-y-3 text-sm text-muted-foreground">
                <p>无法加载门店状态，请确认后端服务已启动。</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() => void refetch()}
                >
                  重试
                </Button>
              </div>
            ) : (
              <>
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  <div className="flex items-start gap-2.5 rounded-2xl bg-secondary/55 p-3.5">
                    <Clock className="mt-0.5 size-4 shrink-0 text-primary" />
                    <div>
                      <dt className="text-xs text-muted-foreground">营业时间</dt>
                      <dd className="mt-0.5 font-medium tabular-num text-foreground">
                        {store?.business_hours || '未配置'}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-2xl bg-secondary/55 p-3.5">
                    <Phone className="mt-0.5 size-4 shrink-0 text-primary" />
                    <div>
                      <dt className="text-xs text-muted-foreground">联系电话</dt>
                      <dd className="mt-0.5 font-medium tabular-num text-foreground">
                        {store?.contact_phone || '未配置'}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-2xl bg-secondary/55 p-3.5 sm:col-span-2">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-citrus-strong" />
                    <div>
                      <dt className="text-xs text-muted-foreground">自提点地址</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {store?.pickup_address || '未配置'}
                      </dd>
                    </div>
                  </div>
                </dl>

                {store?.notice?.trim() && (
                  <div className="flex items-start gap-3 rounded-2xl border border-citrus/25 bg-citrus-soft/80 p-3.5 text-sm">
                    <Megaphone className="mt-0.5 size-4 shrink-0 text-citrus-strong" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-citrus-strong">
                        当前置顶公告
                      </p>
                      <p className="mt-0.5 text-foreground">{store.notice}</p>
                    </div>
                  </div>
                )}

                {store?.updated_at && (
                  <p className="text-right text-[11px] tabular-num text-muted-foreground">
                    最近更新：{formatDateTime(store.updated_at)}
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card className="surface-card flex flex-col rounded-3xl">
          <CardHeader>
            <p className="eyebrow">Current Admin</p>
            <CardTitle className="text-lg">当前管理员账号</CardTitle>
            <CardDescription>独立 origin 会话，安全隔离</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between gap-5">
            {account && (
              <div className="flex items-center gap-4">
                <Avatar className="size-14 border border-border/70">
                  <AvatarImage
                    src={resolveMediaUrl(account.avatar_path)}
                    alt={account.nickname}
                  />
                  <AvatarFallback className="bg-primary-soft text-base font-semibold text-primary">
                    {getAccountInitials(account.nickname, account.username)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-base font-semibold text-foreground">
                    {account.nickname}
                  </p>
                  <p className="truncate text-xs tabular-num text-muted-foreground">
                    @{account.username}
                  </p>
                  <p className="text-xs tabular-num text-muted-foreground">
                    创建于 {formatDate(account.created_at)}
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-4">
              <Separator />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Store className="size-3.5 text-primary" />
                  角色权限
                </span>
                <Badge variant="outline" className="rounded-full">
                  {account?.role || 'ADMIN'}
                </Badge>
              </div>
              <Button
                asChild
                variant="outline"
                className="pressable w-full rounded-full"
              >
                <Link to="/settings">
                  <Settings className="mr-2 size-4" />
                  前往个人设置
                  <ArrowRight className="ml-auto size-4" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </motion.div>
  )
}

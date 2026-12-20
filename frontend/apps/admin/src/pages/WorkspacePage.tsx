import { cn, formatDateTime } from '@campus-mall/shared'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import {
  prismRiseVariants,
  prismStaggerContainer,
} from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Clock3,
  MapPin,
  Megaphone,
  Phone,
  RefreshCw,
  Settings,
  ShieldCheck,
  Store,
} from 'lucide-react'
import { Link } from 'react-router'
import { useStoreInfo } from '@/features/store/queries'
import { useAuthStore } from '@/lib/runtime'

export function WorkspacePage() {
  const account = useAuthStore((state) => state.session?.account)
  const { data: store, isLoading, isError, refetch } = useStoreInfo()

  return (
    <motion.div
      variants={prismStaggerContainer}
      initial="hidden"
      animate="visible"
      className="space-y-4"
    >
      <motion.section
        variants={prismRiseVariants(12)}
        className="solid-panel flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:p-6"
      >
        <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          你好，{account?.nickname || account?.username || '管理员'}
        </h2>

        <Button
          asChild
          className="prism-primary-btn prism-glint h-10 shrink-0 rounded-full border-0 px-5 text-sm font-medium"
        >
          <Link to="/settings">
            <Settings className="size-4" />
            个人设置
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </motion.section>

      <div className="grid gap-4 lg:grid-cols-12">
        <motion.section
          variants={prismRiseVariants(12)}
          className="solid-panel rounded-2xl p-5 sm:p-6 lg:col-span-8"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Store className="size-4.5" />
              </span>
              <h3 className="text-sm font-semibold text-foreground">店铺信息</h3>
            </div>
            {store && (
              <Badge
                variant="outline"
                className={cn(
                  'gap-2 rounded-full px-3 py-1 text-xs font-medium',
                  store.status === 'OPEN'
                    ? 'border-emerald-500/20 bg-status-open-soft text-status-open'
                    : 'border-amber-500/25 bg-status-closed-soft text-status-closed',
                )}
              >
                <span
                  className={cn(
                    'relative inline-flex size-2 rounded-full',
                    store.status === 'OPEN'
                      ? 'prism-pulse-dot bg-emerald-500 text-emerald-500'
                      : 'bg-amber-500',
                  )}
                  aria-hidden="true"
                />
                {store.status === 'OPEN' ? '营业中' : '已打烊'}
              </Badge>
            )}
          </div>

          {isLoading ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="h-16 animate-pulse rounded-xl bg-muted/70"
                />
              ))}
            </div>
          ) : isError ? (
            <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/35 p-4 text-sm text-muted-foreground">
              <span>店铺信息加载失败</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
                className="h-8 rounded-full bg-white px-3.5 text-xs"
              >
                <RefreshCw className="size-3.5" />
                重试
              </Button>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <dl className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-border/80 bg-muted/35 p-3.5">
                  <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock3 className="size-3.5 text-primary" />
                    营业时间
                  </dt>
                  <dd className="mt-1.5 text-sm font-medium text-foreground">
                    {store?.business_hours || '暂未设置'}
                  </dd>
                </div>
                <div className="rounded-xl border border-border/80 bg-muted/35 p-3.5">
                  <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="size-3.5 text-sky-600" />
                    自提点
                  </dt>
                  <dd className="mt-1.5 text-sm font-medium text-foreground">
                    {store?.pickup_address || '暂未设置'}
                  </dd>
                </div>
                <div className="rounded-xl border border-border/80 bg-muted/35 p-3.5">
                  <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Phone className="size-3.5 text-indigo-600" />
                    联系电话
                  </dt>
                  <dd className="font-mono-num mt-1.5 text-sm font-medium text-foreground">
                    {store?.contact_phone || '暂未设置'}
                  </dd>
                </div>
              </dl>

              <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-soft/55 p-3.5">
                <Megaphone className="mt-0.5 size-4 shrink-0 text-amber" />
                <div className="min-w-0 text-xs leading-relaxed">
                  <p className="font-semibold text-amber-foreground">公告</p>
                  <p className="mt-0.5 text-amber-foreground/90">
                    {store?.notice?.trim() || '暂无公告'}
                  </p>
                </div>
              </div>

              {store?.updated_at && (
                <p className="font-mono-num text-right text-[11px] text-muted-foreground">
                  更新于 {formatDateTime(store.updated_at)}
                </p>
              )}
            </div>
          )}
        </motion.section>

        <motion.section
          variants={prismRiseVariants(12)}
          className="solid-panel rounded-2xl p-5 sm:p-6 lg:col-span-4"
        >
          <div className="flex items-center gap-2.5 border-b border-border pb-4">
            <span className="flex size-9 items-center justify-center rounded-xl bg-slate-900 text-sky-400">
              <ShieldCheck className="size-4.5" />
            </span>
            <h3 className="text-sm font-semibold text-foreground">当前账号</h3>
          </div>

          {account && (
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">用户名</dt>
                <dd className="font-mono-num font-medium text-foreground">
                  @{account.username}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">角色</dt>
                <dd className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                  {account.role}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">创建时间</dt>
                <dd className="font-mono-num text-xs text-muted-foreground">
                  {formatDateTime(account.created_at)}
                </dd>
              </div>
            </dl>
          )}
        </motion.section>
      </div>
    </motion.div>
  )
}

import { cn, formatDateTime } from '@campus-mall/shared'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import { Separator } from '@campus-mall/ui/components/separator'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Clock,
  MapPin,
  Megaphone,
  Package,
  Phone,
  Sparkles,
  Store,
  User,
} from 'lucide-react'
import { Link } from 'react-router'
import { useAuthStore } from '@/lib/runtime'
import { useStoreInfo } from '../queries'

export function HomePage() {
  const session = useAuthStore((state) => state.session)
  const { data: store, isLoading, isError, refetch } = useStoreInfo()

  const storeName = store?.name || '校园便利店'
  const isOpen = store?.status === 'OPEN'

  return (
    <div className="flex flex-col gap-10">
      <section className="grid items-center gap-8 pt-2 lg:grid-cols-[1.25fr_0.85fr] lg:gap-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="space-y-6"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="eyebrow text-primary">
              01 / Campus Corner Store
            </span>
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
                    isOpen ? 'animate-pulse bg-primary' : 'bg-muted-foreground/70',
                  )}
                />
                {isOpen ? '正在营业 · 欢迎光临' : '当前休息中 · 暂停下单'}
              </Badge>
            )}
          </div>

          <div className="space-y-4">
            <h1 className="text-4xl font-semibold leading-[1.18] tracking-tight text-foreground sm:text-5xl">
              {storeName}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {session
                ? `你好，${session.account.nickname}。清晨饮品、深夜小食与日常补给已就绪，商品货架即将上线。`
                : '从清晨的第一杯饮品到深夜的自习补给，支持到店自提与宿舍配送，用 1:1 模拟代币轻松完成日常采购。'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {session ? (
              <Button
                asChild
                size="lg"
                className="pressable h-11 rounded-full px-6 font-medium shadow-xs"
              >
                <Link to="/profile">
                  <User className="mr-2 size-4" />
                  管理个人资料
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button
                  asChild
                  size="lg"
                  className="pressable h-11 rounded-full px-6 font-medium shadow-xs"
                >
                  <Link to="/register">
                    <Sparkles className="mr-2 size-4" />
                    注册体验账号
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="pressable h-11 rounded-full bg-card/80 px-6 font-medium"
                >
                  <Link to="/login">已有账号，去登录</Link>
                </Button>
              </>
            )}
          </div>
        </motion.div>

        <motion.aside
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 28, delay: 0.06 }}
          className="surface-card relative overflow-hidden rounded-[1.75rem] p-6 sm:p-7"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-primary/10 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 -left-10 size-36 rounded-full bg-citrus/12 blur-2xl"
          />

          <div className="relative space-y-5">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <p className="eyebrow">Store Info</p>
                <h2 className="text-lg font-semibold text-foreground">
                  门店营业档案
                </h2>
              </div>
              <span className="flex size-10 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <Store className="size-5" />
              </span>
            </div>

            <Separator />

            {isLoading ? (
              <div className="space-y-3.5">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-5 w-5/6" />
                <Skeleton className="h-5 w-2/3" />
              </div>
            ) : isError ? (
              <div className="space-y-3 py-2 text-sm text-muted-foreground">
                <p>暂时无法获取门店信息，请确认后端服务已启动。</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() => void refetch()}
                >
                  重新加载
                </Button>
              </div>
            ) : (
              <dl className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 size-4 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-muted-foreground">营业时间</dt>
                    <dd className="mt-0.5 font-medium tabular-num text-foreground">
                      {store?.business_hours || '暂未填写'}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-citrus-strong" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-muted-foreground">自提地点</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {store?.pickup_address || '暂未填写'}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 size-4 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-muted-foreground">联系电话</dt>
                    <dd className="mt-0.5 font-medium tabular-num text-foreground">
                      {store?.contact_phone || '暂未填写'}
                    </dd>
                  </div>
                </div>
              </dl>
            )}

            {store?.updated_at && (
              <>
                <Separator />
                <p className="text-right text-[11px] tabular-num text-muted-foreground">
                  信息更新于 {formatDateTime(store.updated_at)}
                </p>
              </>
            )}
          </div>
        </motion.aside>
      </section>

      {store?.notice?.trim() && (
        <section className="rounded-3xl border border-citrus/25 bg-[linear-gradient(120deg,rgba(253,240,230,0.92)_0%,rgba(255,253,249,0.92)_100%)] p-5 shadow-xs sm:p-6">
          <div className="flex items-start gap-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-citrus/15 text-citrus-strong">
              <Megaphone className="size-4" />
            </span>
            <div className="min-w-0 space-y-1">
              <p className="eyebrow text-citrus-strong">Notice · 店内公告</p>
              <p className="text-sm leading-relaxed text-foreground sm:text-[15px]">
                {store.notice}
              </p>
            </div>
          </div>
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-2">
        <article className="surface-card flex items-start gap-4 rounded-3xl p-6">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <Store className="size-5" />
          </span>
          <div className="space-y-1.5">
            <p className="eyebrow">02 / Pickup</p>
            <h3 className="text-base font-semibold text-foreground">
              到店自提 · 凭码快取
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              下单生成 6 位专属取货码，课间路过 {store?.pickup_address || '自提点'} 即可快速带走。
            </p>
          </div>
        </article>

        <article className="surface-card flex items-start gap-4 rounded-3xl p-6">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-citrus-soft text-citrus-strong">
            <Package className="size-5" />
          </span>
          <div className="space-y-1.5">
            <p className="eyebrow">03 / Delivery</p>
            <h3 className="text-base font-semibold text-foreground">
              宿舍配送 · 安心直达
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              支持维护校园楼栋与宿舍门牌地址，夜晚赶工或下雨天也能轻松补给日用品。
            </p>
          </div>
        </article>
      </section>
    </div>
  )
}

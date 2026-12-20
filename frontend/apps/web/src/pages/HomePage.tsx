import { cn } from '@campus-mall/shared'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import { PrismScene } from '@campus-mall/ui/components/prism-scene'
import {
  PRISM_SPRING,
  prismRiseVariants,
  prismStaggerContainer,
} from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Clock3,
  Coins,
  MapPin,
  Phone,
  RefreshCw,
  Store,
  Truck,
} from 'lucide-react'
import { Link } from 'react-router'
import { useStoreInfo } from '@/features/store/queries'
import { useAuthStore } from '@/lib/runtime'

const SERVICE_TILES = [
  {
    icon: Truck,
    title: '宿舍配送',
    detail: '填写楼栋与宿舍号即可下单配送',
    tint: 'bg-sky-500/10 text-sky-600',
  },
  {
    icon: Store,
    title: '到店自提',
    detail: '下单生成取货码，前往自提点领取',
    tint: 'bg-indigo-500/10 text-indigo-600',
  },
] as const

export function HomePage() {
  const session = useAuthStore((state) => state.session)
  const { data: store, isLoading, isError, refetch } = useStoreInfo()
  const account = session?.account

  return (
    <motion.div
      variants={prismStaggerContainer}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      <section className="grid gap-5 lg:grid-cols-12">
        <motion.article
          variants={prismRiseVariants(18)}
          className="glass-card prism-edge relative overflow-hidden rounded-[2rem] p-7 sm:p-10 lg:col-span-7"
        >
          <div className="pointer-events-none absolute -right-14 -bottom-10 hidden h-[340px] w-[340px] opacity-90 sm:block lg:-right-12 lg:top-1/2 lg:h-[360px] lg:w-[360px] lg:-translate-y-1/2">
            <PrismScene variant="compact" />
          </div>

          <div className="relative z-10 flex h-full max-w-md flex-col justify-between gap-8">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2.5">
                {store ? (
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
                ) : isLoading ? (
                  <span className="inline-flex items-center rounded-full border border-primary/15 bg-primary/8 px-3 py-1 text-xs font-medium text-primary">
                    加载中...
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full border border-border bg-white/70 px-3 py-1 text-xs font-medium text-muted-foreground">
                    状态暂不可用
                  </span>
                )}
              </div>

              <div>
                <h1 className="font-display text-4xl font-bold tracking-[-0.035em] text-foreground sm:text-5xl sm:leading-[1.12]">
                  {account ? (
                    <>
                      你好，
                      <span className="brand-prism-text mt-1 block truncate">
                        {account.nickname || account.username}
                      </span>
                    </>
                  ) : (
                    '校内便捷购物'
                  )}
                </h1>
                <p className="mt-4 text-sm leading-7 text-muted-foreground sm:text-[15px]">
                  支持宿舍配送与到店自提，使用模拟代币完成结算。
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {account ? (
                <Button
                  asChild
                  className="prism-primary-btn prism-glint h-11 rounded-full border-0 px-6 text-sm font-medium"
                >
                  <Link to="/profile">
                    个人中心
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              ) : (
                <>
                  <Button
                    asChild
                    className="prism-primary-btn prism-glint h-11 rounded-full border-0 px-6 text-sm font-medium"
                  >
                    <Link to="/login">
                      登录
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    className="h-11 rounded-full border-white/80 bg-white/75 px-6 text-sm font-medium text-foreground shadow-sm backdrop-blur-md hover:bg-white"
                  >
                    <Link to="/register">注册</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </motion.article>

        <div className="grid gap-5 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
          <motion.article
            variants={prismRiseVariants(18)}
            className="glass-card rounded-[1.75rem] p-6"
          >
            <h2 className="text-sm font-semibold text-foreground">门店信息</h2>

            {isLoading ? (
              <div className="mt-5 space-y-3">
                <div className="h-5 w-2/3 animate-pulse rounded-lg bg-secondary" />
                <div className="h-5 w-4/5 animate-pulse rounded-lg bg-secondary" />
                <div className="h-5 w-1/2 animate-pulse rounded-lg bg-secondary" />
              </div>
            ) : isError ? (
              <div className="mt-5 flex flex-col items-start gap-3 rounded-2xl border border-border/80 bg-white/60 p-4 text-sm text-muted-foreground">
                <span>门店信息加载失败</span>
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
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-start gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Clock3 className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">营业时间</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {store?.business_hours || '暂未设置'}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
                    <MapPin className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">自提点</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {store?.pickup_address || '暂未设置'}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600">
                    <Phone className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">联系电话</dt>
                    <dd className="font-mono-num mt-0.5 font-medium text-foreground">
                      {store?.contact_phone || '暂未设置'}
                    </dd>
                  </div>
                </div>
              </dl>
            )}
          </motion.article>

          <motion.article
            variants={prismRiseVariants(18)}
            className="glass-card relative overflow-hidden rounded-[1.75rem] p-6"
          >
            <div
              className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(245,158,11,0.28) 0%, transparent 72%)',
              }}
              aria-hidden="true"
            />
            <div className="relative z-10 flex items-start gap-3.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-amber-soft text-amber ring-1 ring-amber-500/20">
                <Coins className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">模拟代币</p>
                <p className="font-mono-num mt-1.5 inline-flex items-baseline gap-1.5 rounded-xl border border-amber-500/20 bg-white/75 px-3 py-1 text-xs font-medium text-amber-foreground">
                  <span>1 代币</span>
                  <span className="opacity-50">=</span>
                  <span>¥1.00</span>
                </p>
                <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                  用于站内充值、下单与退款
                </p>
              </div>
            </div>
          </motion.article>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {SERVICE_TILES.map((item) => {
          const Icon = item.icon
          return (
            <motion.article
              key={item.title}
              variants={prismRiseVariants(14)}
              whileHover={{ y: -3 }}
              transition={PRISM_SPRING.tactile}
              className="glass-card flex items-start gap-3.5 rounded-2xl p-5"
            >
              <span
                className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${item.tint}`}
              >
                <Icon className="size-4.5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {item.detail}
                </p>
              </div>
            </motion.article>
          )
        })}
      </section>
    </motion.div>
  )
}

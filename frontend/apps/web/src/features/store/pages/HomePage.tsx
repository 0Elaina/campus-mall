import { Button } from '@campus-mall/ui/components/button'
import { PrismScene } from '@campus-mall/ui/components/prism-scene'
import { StatusPill } from '@campus-mall/ui/components/status-pill'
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
  ShieldCheck,
  Sparkles,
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
    detail: '支持楼栋门牌地址簿与一键下单配送',
    tint: 'bg-sky-500/10 text-sky-600',
  },
  {
    icon: Store,
    title: '到店自提',
    detail: '下单生成 6 位取货码，随到随取零等待',
    tint: 'bg-indigo-500/10 text-indigo-600',
  },
  {
    icon: ShieldCheck,
    title: '安全会话',
    detail: '双 JWT 无感续期与密码变更全端下线',
    tint: 'bg-emerald-500/10 text-emerald-600',
  },
] as const

export function HomePage() {
  const session = useAuthStore((state) => state.session)
  const { data: store, isLoading } = useStoreInfo()
  const account = session?.account

  return (
    <motion.div
      variants={prismStaggerContainer}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* 非对称光学 Bento 主区 */}
      <section className="grid gap-5 lg:grid-cols-12">
        <motion.article
          variants={prismRiseVariants(18)}
          className="glass-card prism-edge relative overflow-hidden rounded-[2rem] p-7 sm:p-10 lg:col-span-7"
        >
          {/* 右侧光学棱镜折射舞台 */}
          <div className="pointer-events-none absolute -right-14 -bottom-10 hidden h-[340px] w-[340px] opacity-90 sm:block lg:-right-12 lg:top-1/2 lg:h-[360px] lg:w-[360px] lg:-translate-y-1/2">
            <PrismScene variant="compact" />
          </div>

          <div className="relative z-10 flex h-full max-w-md flex-col justify-between gap-8">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2.5">
                {store ? (
                  <StatusPill status={store.status} />
                ) : isLoading ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-primary/8 px-3 py-1 text-xs font-medium text-primary">
                    <Sparkles className="size-3" />
                    正在同步营业态
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white/70 px-3 py-1 text-xs font-medium text-muted-foreground">
                    门店状态暂不可用
                  </span>
                )}
                <span className="font-mono-num rounded-full border border-border bg-white/65 px-2.5 py-1 text-[11px] font-medium tracking-wider text-muted-foreground">
                  1:1 TOKEN
                </span>
              </div>

              <div>
                <h1 className="font-display text-4xl font-bold tracking-[-0.035em] text-foreground sm:text-5xl sm:leading-[1.12]">
                  {account ? (
                    <>
                      欢迎回来，
                      <span className="brand-prism-text mt-1 block truncate">
                        {account.nickname || account.username}
                      </span>
                    </>
                  ) : (
                    <>
                      清透顺手的
                      <span className="brand-prism-text mt-1 block">
                        校园便利站
                      </span>
                    </>
                  )}
                </h1>
                <p className="mt-4 text-sm leading-7 text-muted-foreground sm:text-[15px]">
                  以与人民币 1:1 锚定的模拟代币完成日常选购，支持到店自提与宿舍配送双履约方式。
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
                    管理个人资料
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
                      登录账号
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    className="h-11 rounded-full border-white/80 bg-white/75 px-6 text-sm font-medium text-foreground shadow-sm backdrop-blur-md hover:bg-white"
                  >
                    <Link to="/register">快速注册</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </motion.article>

        {/* 右侧双叠信息卡 */}
        <div className="grid gap-5 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
          <motion.article
            variants={prismRiseVariants(18)}
            className="glass-card rounded-[1.75rem] p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">
                门店营业信息
              </h2>
              <span className="font-mono-num text-[11px] tracking-widest text-muted-foreground">
                INFO
              </span>
            </div>

            {isLoading ? (
              <div className="mt-5 space-y-3">
                <div className="h-5 w-2/3 animate-pulse rounded-lg bg-secondary" />
                <div className="h-5 w-4/5 animate-pulse rounded-lg bg-secondary" />
                <div className="h-5 w-1/2 animate-pulse rounded-lg bg-secondary" />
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
                      {store?.business_hours || '暂未配置'}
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
                      {store?.pickup_address || '暂未配置'}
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
                      {store?.contact_phone || '暂未配置'}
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
                <p className="text-sm font-semibold text-foreground">
                  1:1 模拟代币结算
                </p>
                <p className="font-mono-num mt-1.5 inline-flex items-baseline gap-1.5 rounded-xl border border-amber-500/20 bg-white/75 px-3 py-1 text-xs font-medium text-amber-foreground">
                  <span>1.00 TOKEN</span>
                  <span className="opacity-50">=</span>
                  <span>¥1.00</span>
                </p>
                <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                  账务采用整数分精度与原子流水记录，充值、下单、退款全程可追溯。
                </p>
              </div>
            </div>
          </motion.article>
        </div>
      </section>

      {/* 底部三联服务导览 */}
      <section className="grid gap-4 sm:grid-cols-3">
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

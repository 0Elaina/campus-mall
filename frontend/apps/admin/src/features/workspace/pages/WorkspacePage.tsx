import { formatDateTime } from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { StatusPill } from '@campus-mall/ui/components/status-pill'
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
  Settings,
  ShieldCheck,
  Store,
} from 'lucide-react'
import { Link } from 'react-router'
import { useStoreInfo } from '@/features/store/queries'
import { useAuthStore } from '@/lib/runtime'

export function WorkspacePage() {
  const account = useAuthStore((state) => state.session?.account)
  const { data: store, isLoading } = useStoreInfo()

  return (
    <motion.div
      variants={prismStaggerContainer}
      initial="hidden"
      animate="visible"
      className="space-y-4"
    >
      {/* 顶部问候条 */}
      <motion.section
        variants={prismRiseVariants(12)}
        className="solid-panel flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:p-6"
      >
        <div className="space-y-1">
          <p className="font-mono-num text-[11px] font-medium tracking-[0.16em] text-primary">
            WORKSPACE
          </p>
          <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            你好，{account?.nickname || account?.username || '管理员'}
          </h2>
          <p className="text-sm text-muted-foreground">
            管理后台底座已就绪，当前可核查门店状态并维护管理员账号。
          </p>
        </div>

        <Button
          asChild
          className="prism-primary-btn prism-glint h-10 shrink-0 rounded-full border-0 px-5 text-sm font-medium"
        >
          <Link to="/settings">
            <Settings className="size-4" />
            账号设置
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </motion.section>

      {/* 双栏紧凑实面信息卡 */}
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
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  店铺信息概览
                </h3>
                <p className="text-xs text-muted-foreground">
                  实时同步门店公开配置与公告
                </p>
              </div>
            </div>
            {store && <StatusPill status={store.status} />}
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
          ) : (
            <div className="mt-5 space-y-4">
              <dl className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-border/80 bg-muted/35 p-3.5">
                  <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock3 className="size-3.5 text-primary" />
                    营业时间
                  </dt>
                  <dd className="mt-1.5 text-sm font-medium text-foreground">
                    {store?.business_hours || '暂未配置'}
                  </dd>
                </div>
                <div className="rounded-xl border border-border/80 bg-muted/35 p-3.5">
                  <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="size-3.5 text-sky-600" />
                    自提点
                  </dt>
                  <dd className="mt-1.5 text-sm font-medium text-foreground">
                    {store?.pickup_address || '暂未配置'}
                  </dd>
                </div>
                <div className="rounded-xl border border-border/80 bg-muted/35 p-3.5">
                  <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Phone className="size-3.5 text-indigo-600" />
                    联系电话
                  </dt>
                  <dd className="font-mono-num mt-1.5 text-sm font-medium text-foreground">
                    {store?.contact_phone || '暂未配置'}
                  </dd>
                </div>
              </dl>

              <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-soft/55 p-3.5">
                <Megaphone className="mt-0.5 size-4 shrink-0 text-amber" />
                <div className="min-w-0 text-xs leading-relaxed">
                  <p className="font-semibold text-amber-foreground">置顶公告</p>
                  <p className="mt-0.5 text-amber-foreground/90">
                    {store?.notice?.trim() || '当前暂无置顶公告'}
                  </p>
                </div>
              </div>

              {store?.updated_at && (
                <p className="font-mono-num text-right text-[11px] text-muted-foreground">
                  最近更新：{formatDateTime(store.updated_at)}
                </p>
              )}
            </div>
          )}
        </motion.section>

        <motion.section
          variants={prismRiseVariants(12)}
          className="solid-panel flex flex-col justify-between rounded-2xl p-5 sm:p-6 lg:col-span-4"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 border-b border-border pb-4">
              <span className="flex size-9 items-center justify-center rounded-xl bg-slate-900 text-sky-400">
                <ShieldCheck className="size-4.5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  当前会话
                </h3>
                <p className="text-xs text-muted-foreground">管理员鉴权详情</p>
              </div>
            </div>

            {account && (
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">账号</dt>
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
                  <dt className="text-muted-foreground">端类型</dt>
                  <dd className="font-mono-num text-xs text-foreground">
                    {account.account_type}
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
          </div>

          <p className="mt-5 rounded-xl bg-muted/50 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
            商品、订单、用户与经营统计模块将在后续分支逐步接入侧栏。
          </p>
        </motion.section>
      </div>
    </motion.div>
  )
}

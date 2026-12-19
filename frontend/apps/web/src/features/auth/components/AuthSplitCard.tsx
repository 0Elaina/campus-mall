import type { ReactNode } from 'react'
import { cn, type StoreInfo } from '@campus-mall/shared'
import { Badge } from '@campus-mall/ui/components/badge'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { motion } from 'framer-motion'
import { ArrowLeft, Clock, MapPin, Store } from 'lucide-react'
import { Link } from 'react-router'

interface AuthSplitCardProps {
  eyebrow: string
  title: string
  description: string
  store?: StoreInfo
  storeLoading?: boolean
  storeError?: boolean
  children: ReactNode
  footer: ReactNode
}

export function AuthSplitCard({
  eyebrow,
  title,
  description,
  store,
  storeLoading = false,
  storeError = false,
  children,
  footer,
}: AuthSplitCardProps) {
  const storeName = store?.name || '校园便利店'
  const isOpen = store?.status === 'OPEN'
  const renderStoreValue = (value?: string, className?: string) => {
    if (storeLoading) {
      return <Skeleton className="ml-auto h-3.5 w-24" />
    }
    if (storeError) {
      return <span className="ml-auto text-muted-foreground">暂未获取</span>
    }
    return (
      <span className={cn('ml-auto truncate text-right', className)}>
        {value?.trim() || '暂未配置'}
      </span>
    )
  }

  return (
    <main className="canvas-paper relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      <div className="absolute left-4 top-4 sm:left-6 sm:top-6">
        <Link
          to="/"
          className="surface-glass pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          返回店铺
        </Link>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="surface-card grid w-full max-w-[920px] overflow-hidden rounded-[1.75rem] lg:grid-cols-[1.05fr_1fr]"
      >
        <section className="relative hidden flex-col justify-between overflow-hidden bg-[linear-gradient(155deg,#eff6f1_0%,#faf6ee_52%,#fdefe3_100%)] p-10 lg:flex">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-primary/12 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 -left-16 size-64 rounded-full bg-citrus/14 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(47,125,87,0.08)_1px,transparent_1px)] [background-size:20px_20px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
          />

          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex size-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                <Store className="size-5" />
              </span>
              <div className="leading-none">
                <p className="text-sm font-semibold text-foreground">
                  {storeName}
                </p>
                <p className="eyebrow mt-1 text-[9px]">Campus Mall</p>
              </div>
            </div>

            {store && (
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full border-white/70 px-3 py-1 text-[11px] font-medium shadow-xs backdrop-blur-sm',
                  isOpen
                    ? 'bg-white/75 text-primary'
                    : 'bg-white/75 text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'mr-1.5 inline-block size-1.5 rounded-full',
                    isOpen ? 'bg-primary' : 'bg-muted-foreground/70',
                  )}
                />
                {isOpen ? '营业中' : '休息中'}
              </Badge>
            )}
          </div>

          <div className="relative my-10 space-y-5">
            <p className="eyebrow text-primary">Morning to Midnight</p>
            <h2 className="text-3xl font-semibold leading-[1.25] tracking-tight text-foreground">
              把日常所需，
              <br />
              温柔地放进楼下转角。
            </h2>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              清清爽爽的校园小店，支持到店自提与宿舍配送，用 1:1 模拟代币轻松完成每一笔补给。
            </p>
          </div>

          <div className="relative space-y-2.5 rounded-2xl border border-white/80 bg-white/65 p-4 text-xs text-muted-foreground shadow-xs backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <Clock className="size-3.5 shrink-0 text-primary" />
              <span className="font-medium text-foreground">营业时间</span>
              {renderStoreValue(store?.business_hours, 'tabular-num')}
            </div>
            <div className="flex items-center gap-2.5">
              <MapPin className="size-3.5 shrink-0 text-citrus-strong" />
              <span className="font-medium text-foreground">自提地点</span>
              {renderStoreValue(store?.pickup_address)}
            </div>
          </div>
        </section>

        <section className="flex flex-col justify-center bg-card/95 p-7 sm:p-10">
          <div className="mb-7 space-y-2">
            <div className="mb-4 flex items-center gap-2 lg:hidden">
              <span className="flex size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Store className="size-4" />
              </span>
              <span className="text-sm font-semibold text-foreground">
                {storeName}
              </span>
            </div>
            <p className="eyebrow text-primary">{eyebrow}</p>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {title}
            </h1>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>

          {children}

          <div className="mt-6 text-center text-sm text-muted-foreground">
            {footer}
          </div>
        </section>
      </motion.div>
    </main>
  )
}

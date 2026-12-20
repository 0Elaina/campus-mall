import type { ReactNode } from 'react'
import { cn } from '@campus-mall/shared'
import { Badge } from '@campus-mall/ui/components/badge'
import { BrandMark } from '@campus-mall/ui/components/brand-mark'
import { PrismScene } from '@campus-mall/ui/components/prism-scene'
import { PRISM_EASE } from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import { Clock3, MapPin } from 'lucide-react'
import { Link } from 'react-router'
import { useStoreInfo } from '@/features/store/queries'

interface AuthSplitCardProps {
  title: string
  subtitle?: string
  footer: ReactNode
  children: ReactNode
}

export function AuthSplitCard({
  title,
  subtitle,
  footer,
  children,
}: AuthSplitCardProps) {
  const { data: store } = useStoreInfo()

  return (
    <main className="prism-canvas flex min-h-screen items-center justify-center p-4 sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.48, ease: PRISM_EASE.enter }}
        className="glass-panel prism-edge relative z-10 grid w-full max-w-[920px] overflow-hidden rounded-[2rem] md:grid-cols-12"
      >
        {/* 左侧光学棱镜展示舞台 */}
        <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-white/60 bg-gradient-to-br from-sky-50/90 via-blue-50/65 to-indigo-50/75 p-8 md:col-span-5 md:flex">
          <div className="pointer-events-none absolute inset-x-0 top-10 bottom-20 flex items-center justify-center opacity-90">
            <div className="aspect-square w-[112%] max-w-[360px]">
              <PrismScene variant="stage" />
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between gap-2">
            <Link
              to="/"
              aria-label="返回 Campus Mall 首页"
              className="rounded-full transition-opacity hover:opacity-85"
            >
              <BrandMark size="md" variant="web" />
            </Link>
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

          <div className="relative z-10 min-h-[20px]">
            {store && (store.business_hours || store.pickup_address) && (
              <div className="space-y-2 rounded-2xl border border-white/80 bg-white/65 p-3.5 text-xs text-muted-foreground backdrop-blur-md">
                {store.business_hours && (
                  <p className="flex items-center gap-2">
                    <Clock3 className="size-3.5 shrink-0 text-primary" />
                    <span>{store.business_hours}</span>
                  </p>
                )}
                {store.pickup_address && (
                  <p className="flex items-center gap-2">
                    <MapPin className="size-3.5 shrink-0 text-sky-600" />
                    <span className="truncate">{store.pickup_address}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* 右侧表单面板 */}
        <section className="flex flex-col justify-center bg-white/60 p-7 sm:p-10 md:col-span-7">
          <div className="mb-6 flex items-center justify-between md:hidden">
            <Link to="/" aria-label="返回首页">
              <BrandMark size="md" variant="web" />
            </Link>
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

          <div className="mb-7 space-y-1">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
              {title}
            </h1>
            {subtitle && (
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            )}
          </div>

          {children}

          <div className="mt-6 border-t border-border/70 pt-5 text-center text-sm text-muted-foreground">
            {footer}
          </div>
        </section>
      </motion.div>
    </main>
  )
}

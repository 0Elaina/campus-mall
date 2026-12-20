import { cn } from '@campus-mall/shared'
import { Badge } from '@campus-mall/ui/components/badge'
import { BrandMark } from '@campus-mall/ui/components/brand-mark'
import { PRISM_SPRING } from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import { RefreshCw } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router'
import { adminNavItems } from '@/app/nav-items'
import { useStoreInfo } from '@/features/store/queries'

interface AdminSidebarProps {
  onNavigate?: () => void
  className?: string
  layoutGroup?: string
}

export function AdminSidebar({
  onNavigate,
  className,
  layoutGroup = 'admin-nav-desktop',
}: AdminSidebarProps) {
  const location = useLocation()
  const { data: store, isError, refetch } = useStoreInfo()

  return (
    <aside
      className={cn(
        'flex h-full flex-col justify-between gap-6 p-4',
        className,
      )}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2 pt-1">
          <Link
            to="/"
            onClick={onNavigate}
            aria-label="Campus Mall 管理控制台"
            className="rounded-xl transition-opacity hover:opacity-85"
          >
            <BrandMark size="md" variant="admin" />
          </Link>
        </div>

        <nav className="space-y-1" aria-label="后台导航">
          {adminNavItems.map((item) => {
            const Icon = item.icon
            const active = item.end
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to)

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className="relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
              >
                {active && (
                  <motion.span
                    layoutId={layoutGroup}
                    transition={PRISM_SPRING.indicator}
                    className="absolute inset-0 rounded-xl bg-white shadow-sm ring-1 ring-primary/15"
                  />
                )}
                <Icon
                  className={cn(
                    'relative z-10 size-4',
                    active ? 'text-primary' : 'text-muted-foreground',
                  )}
                />
                <span
                  className={cn(
                    'relative z-10',
                    active
                      ? 'text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {item.label}
                </span>
              </NavLink>
            )
          })}
        </nav>
      </div>

      <div className="rounded-2xl border border-white/80 bg-white/65 p-3.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-foreground">门店状态</span>
          {store ? (
            <Badge
              variant="outline"
              className={cn(
                'gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
                store.status === 'OPEN'
                  ? 'border-emerald-500/20 bg-status-open-soft text-status-open'
                  : 'border-amber-500/25 bg-status-closed-soft text-status-closed',
              )}
            >
              <span
                className={cn(
                  'relative inline-flex size-1.5 rounded-full',
                  store.status === 'OPEN'
                    ? 'prism-pulse-dot bg-emerald-500 text-emerald-500'
                    : 'bg-amber-500',
                )}
                aria-hidden="true"
              />
              {store.status === 'OPEN' ? '营业中' : '已打烊'}
            </Badge>
          ) : isError ? (
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <RefreshCw className="size-3" />
              重试
            </button>
          ) : (
            <span className="text-muted-foreground">加载中</span>
          )}
        </div>
        <p className="mt-2 truncate text-muted-foreground">
          {store
            ? store.business_hours || '暂未设置营业时间'
            : isError
              ? '门店信息加载失败'
              : '正在获取门店信息'}
        </p>
      </div>
    </aside>
  )
}

import { cn } from '@campus-mall/shared'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@campus-mall/ui/components/tooltip'
import {
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Store,
} from 'lucide-react'
import { NavLink } from 'react-router'

export const adminNavItems = [
  { to: '/', label: '工作台', icon: LayoutDashboard, end: true },
  { to: '/settings', label: '个人设置', icon: Settings, end: false },
] as const

interface AdminSidebarContentProps {
  storeName: string
  collapsed?: boolean
  onToggleCollapse?: () => void
  onNavigate?: () => void
}

export function AdminSidebarContent({
  storeName,
  collapsed = false,
  onToggleCollapse,
  onNavigate,
}: AdminSidebarContentProps) {
  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-border/70 px-4',
          collapsed ? 'justify-center px-2' : 'justify-between',
        )}
      >
        <div
          className={cn(
            'flex min-w-0 items-center gap-2.5',
            collapsed && 'justify-center',
          )}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-foreground text-background shadow-xs">
            <Store className="size-4" />
          </span>
          {!collapsed && (
            <div className="min-w-0 leading-none">
              <p className="truncate text-sm font-semibold text-foreground">
                {storeName}
              </p>
              <p className="eyebrow mt-1 text-[9px]">Admin Console</p>
            </div>
          )}
        </div>
      </div>

      <nav aria-label="后台导航" className="flex-1 space-y-1 p-3">
        {!collapsed && (
          <p className="eyebrow px-3 pb-2 pt-1 text-[10px]">Workspace</p>
        )}
        {adminNavItems.map(({ to, label, icon: Icon, end }) => {
          const link = (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'pressable flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  collapsed && 'justify-center px-0',
                  isActive
                    ? 'bg-primary-soft text-primary'
                    : 'text-muted-foreground hover:bg-secondary/80 hover:text-foreground',
                )
              }
            >
              <Icon className="size-4 shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </NavLink>
          )

          if (!collapsed) {
            return link
          }

          return (
            <Tooltip key={to}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right">{label}</TooltipContent>
            </Tooltip>
          )
        })}
      </nav>

      {onToggleCollapse && (
        <div className="border-t border-border/70 p-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? '展开侧边栏' : '折叠侧边栏'}
            className={cn(
              'pressable flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary/80 hover:text-foreground',
              collapsed && 'justify-center px-0',
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <>
                <PanelLeftClose className="size-4" />
                <span>折叠侧边栏</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  )
}

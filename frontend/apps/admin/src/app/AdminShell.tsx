import { useState } from 'react'
import { cn, getAccountInitials, resolveMediaUrl } from '@campus-mall/shared'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@campus-mall/ui/components/avatar'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@campus-mall/ui/components/dropdown-menu'
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '@campus-mall/ui/components/sheet'
import { LogOut, Menu, Settings } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router'
import { AdminSidebar } from '@/app/AdminSidebar'
import { adminNavItems } from '@/app/nav-items'
import { useLogout } from '@/features/auth/hooks'
import { useStoreInfo } from '@/features/store/queries'
import { useAuthStore } from '@/lib/runtime'

export function AdminShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const session = useAuthStore((state) => state.session)
  const { data: store } = useStoreInfo()
  const logout = useLogout('/login')

  const account = session?.account
  const avatarSrc = resolveMediaUrl(account?.avatar_path ?? '')

  const currentNav = adminNavItems.find((item) =>
    item.end
      ? location.pathname === item.to
      : location.pathname.startsWith(item.to),
  )

  return (
    <div className="prism-canvas-admin flex min-h-screen gap-4 p-3 sm:p-4">
      {/* 桌面端悬浮圆角玻璃侧轨 */}
      <div className="glass-nav sticky top-4 hidden h-[calc(100vh-2rem)] w-60 shrink-0 rounded-[1.75rem] lg:block">
        <AdminSidebar />
      </div>

      {/* 主内容列 */}
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <header className="glass-nav sticky top-3 z-30 flex h-14 items-center justify-between gap-3 rounded-2xl px-3 sm:top-4 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="rounded-xl lg:hidden"
                  aria-label="打开导航菜单"
                >
                  <Menu className="size-4" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="glass-panel w-64 border-r p-0"
              >
                <SheetTitle className="sr-only">后台导航菜单</SheetTitle>
                <AdminSidebar
                  layoutGroup="admin-nav-mobile"
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>

            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-foreground sm:text-base">
                {currentNav?.label ?? '管理后台'}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {store && (
              <Badge
                variant="outline"
                className={cn(
                  'hidden gap-2 rounded-full px-3 py-1 text-xs font-medium sm:inline-flex',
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

            {account && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="管理员菜单"
                    className="flex items-center gap-2 rounded-full border border-white/80 bg-white/80 p-1 pr-3 text-sm font-medium text-foreground shadow-xs transition hover:bg-white"
                  >
                    <Avatar className="size-7 ring-1 ring-primary/15">
                      {avatarSrc && (
                        <AvatarImage src={avatarSrc} alt={account.nickname} />
                      )}
                      <AvatarFallback className="bg-slate-900 text-xs font-semibold text-white">
                        {getAccountInitials(account.nickname, account.username)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="max-w-28 truncate">
                      {account.nickname || account.username}
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="glass-panel w-52 rounded-2xl p-1.5"
                >
                  <DropdownMenuLabel className="px-2.5 py-2">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {account.nickname || account.username}
                    </p>
                    <p className="font-mono-num truncate text-xs font-normal text-muted-foreground">
                      @{account.username}
                    </p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-border/70" />
                  <DropdownMenuItem asChild className="rounded-xl px-2.5 py-2">
                    <Link to="/settings">
                      <Settings className="size-4 text-primary" />
                      个人设置
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-border/70" />
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={logout.isPending}
                    onSelect={() => logout.mutate()}
                    className="rounded-xl px-2.5 py-2"
                  >
                    <LogOut className="size-4" />
                    退出登录
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 pb-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

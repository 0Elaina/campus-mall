import { useState } from 'react'
import {
  cn,
  getAccountInitials,
  resolveMediaUrl,
} from '@campus-mall/shared'
import { Avatar, AvatarFallback, AvatarImage } from '@campus-mall/ui/components/avatar'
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
  SheetHeader,
  SheetTitle,
} from '@campus-mall/ui/components/sheet'
import { ChevronDown, LogOut, Menu, Settings } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router'
import { useLogout } from '@/features/auth/hooks'
import { useStoreInfo } from '@/features/store/queries'
import { useAuthStore } from '@/lib/runtime'
import { adminNavItems } from '../nav-items'
import { AdminSidebarContent } from './AdminSidebar'

export function AdminShell() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const account = useAuthStore((state) => state.session?.account)
  const { data: store } = useStoreInfo()
  const logout = useLogout('/login')

  const storeName = store?.name || '校园便利店'
  const isOpen = store?.status === 'OPEN'
  const currentTitle =
    adminNavItems.find((item) =>
      item.end
        ? location.pathname === item.to
        : location.pathname.startsWith(item.to),
    )?.label ?? '管理后台'

  return (
    <div className="canvas-paper flex min-h-screen">
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 border-r border-border/75 bg-card/85 backdrop-blur-md transition-[width] duration-200 lg:block',
          collapsed ? 'w-[72px]' : 'w-60',
        )}
      >
        <AdminSidebarContent
          storeName={storeName}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((prev) => !prev)}
        />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>后台导航菜单</SheetTitle>
          </SheetHeader>
          <AdminSidebarContent
            storeName={storeName}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border/70 bg-background/80 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="打开导航菜单"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl lg:hidden"
            >
              <Menu className="size-5" />
            </Button>

            <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-lg">
              {currentTitle}
            </h1>

            {store && (
              <Badge
                variant="outline"
                className={cn(
                  'hidden shrink-0 rounded-full border-transparent px-2.5 py-0.5 text-[11px] font-medium sm:inline-flex',
                  isOpen
                    ? 'bg-primary-soft text-primary'
                    : 'bg-secondary text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'mr-1.5 inline-block size-1.5 rounded-full',
                    isOpen ? 'bg-primary' : 'bg-muted-foreground/70',
                  )}
                />
                {isOpen ? '营业中' : '已打烊'}
              </Badge>
            )}
          </div>

          {account && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="pressable flex items-center gap-2 rounded-full border border-border/70 bg-card/85 py-1 pl-1 pr-2.5 text-sm transition-colors hover:bg-card"
                >
                  <Avatar className="size-7">
                    <AvatarImage
                      src={resolveMediaUrl(account.avatar_path)}
                      alt={account.nickname}
                    />
                    <AvatarFallback className="bg-primary-soft text-xs font-medium text-primary">
                      {getAccountInitials(account.nickname, account.username)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-28 truncate font-medium text-foreground sm:inline">
                    {account.nickname}
                  </span>
                  <ChevronDown className="size-3.5 text-muted-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 rounded-2xl p-1.5">
                <DropdownMenuLabel className="px-2.5 py-2">
                  <p className="truncate text-sm font-medium text-foreground">
                    {account.nickname}
                  </p>
                  <p className="truncate text-xs font-normal text-muted-foreground">
                    @{account.username} · 管理员
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="rounded-xl px-2.5 py-2">
                  <Link to="/settings">
                    <Settings className="mr-2 size-4" />
                    个人设置
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={logout.isPending}
                  onSelect={() => logout.mutate()}
                  className="rounded-xl px-2.5 py-2 text-destructive focus:bg-destructive-soft focus:text-destructive"
                >
                  <LogOut className="mr-2 size-4" />
                  退出登录
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

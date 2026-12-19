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
import { ChevronDown, LogIn, LogOut, Store, User, UserPlus } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router'
import { useLogout } from '@/features/auth/hooks'
import { useStoreInfo } from '@/features/store/queries'
import { useAuthStore } from '@/lib/runtime'
import { StoreNoticeBar } from './StoreNoticeBar'

export function CustomerShell() {
  const session = useAuthStore((state) => state.session)
  const { data: store } = useStoreInfo()
  const logout = useLogout('/')

  const account = session?.account
  const storeName = store?.name || '校园便利店'
  const isOpen = store?.status === 'OPEN'

  return (
    <div className="canvas-paper flex min-h-screen flex-col">
      <StoreNoticeBar notice={store?.notice} />

      <header className="sticky top-0 z-40 px-4 pt-3 sm:px-6">
        <nav
          aria-label="主导航"
          className="surface-glass mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 rounded-full px-3 sm:px-4"
        >
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/"
              className="pressable group flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-transform group-hover:scale-105">
                <Store className="size-4" />
              </span>
              <span className="flex min-w-0 flex-col leading-none">
                <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                  {storeName}
                </span>
                <span className="eyebrow mt-1 hidden text-[9px] sm:block">
                  Campus Mall
                </span>
              </span>
            </Link>

            {store && (
              <Badge
                variant="outline"
                className={cn(
                  'hidden shrink-0 rounded-full border-transparent px-2.5 py-0.5 text-[11px] font-medium md:inline-flex',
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
                {isOpen ? '营业中' : '休息中'}
              </Badge>
            )}
          </div>

          <div className="hidden items-center gap-1 sm:flex">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                cn(
                  'pressable rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary-soft text-primary'
                    : 'text-muted-foreground hover:bg-secondary/80 hover:text-foreground',
                )
              }
            >
              货架首页
            </NavLink>
            {account && (
              <NavLink
                to="/profile"
                className={({ isActive }) =>
                  cn(
                    'pressable rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary-soft text-primary'
                      : 'text-muted-foreground hover:bg-secondary/80 hover:text-foreground',
                  )
                }
              >
                个人中心
              </NavLink>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {account ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="pressable flex items-center gap-2 rounded-full border border-border/70 bg-card/75 py-1 pl-1 pr-2.5 text-sm transition-colors hover:bg-card"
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
                    <span className="hidden max-w-24 truncate font-medium text-foreground sm:inline">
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
                      @{account.username}
                    </p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="rounded-xl px-2.5 py-2">
                    <Link to="/profile">
                      <User className="mr-2 size-4" />
                      个人中心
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
            ) : (
              <>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="rounded-full px-3.5 text-muted-foreground hover:text-foreground"
                >
                  <Link to="/login">登录</Link>
                </Button>
                <Button
                  asChild
                  size="sm"
                  className="pressable rounded-full px-4 shadow-xs"
                >
                  <Link to="/register">注册</Link>
                </Button>
              </>
            )}
          </div>
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-24 pt-6 sm:px-6 sm:pb-12 sm:pt-8">
        <Outlet />
      </main>

      <footer className="hidden border-t border-border/60 py-6 text-center text-xs text-muted-foreground sm:block">
        <p className="tracking-wide">
          {storeName} · 校园清晨到深夜的日常补给站
        </p>
      </footer>

      <nav
        aria-label="移动端导航"
        className="surface-glass fixed inset-x-4 bottom-3 z-40 flex h-14 items-center justify-around rounded-full px-2 sm:hidden"
      >
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            cn(
              'flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[11px] font-medium transition-colors',
              isActive ? 'text-primary' : 'text-muted-foreground',
            )
          }
        >
          <Store className="size-4" />
          <span>货架</span>
        </NavLink>
        {account ? (
          <NavLink
            to="/profile"
            className={({ isActive }) =>
              cn(
                'flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[11px] font-medium transition-colors',
                isActive ? 'text-primary' : 'text-muted-foreground',
              )
            }
          >
            <User className="size-4" />
            <span>我的</span>
          </NavLink>
        ) : (
          <>
            <NavLink
              to="/login"
              className={({ isActive }) =>
                cn(
                  'flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[11px] font-medium transition-colors',
                  isActive ? 'text-primary' : 'text-muted-foreground',
                )
              }
            >
              <LogIn className="size-4" />
              <span>登录</span>
            </NavLink>
            <NavLink
              to="/register"
              className={({ isActive }) =>
                cn(
                  'flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[11px] font-medium transition-colors',
                  isActive ? 'text-primary' : 'text-muted-foreground',
                )
              }
            >
              <UserPlus className="size-4" />
              <span>注册</span>
            </NavLink>
          </>
        )}
      </nav>
    </div>
  )
}

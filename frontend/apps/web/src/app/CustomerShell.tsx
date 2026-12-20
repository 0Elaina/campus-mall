import {
  CART_RULES,
  getAccountInitials,
  resolveMediaUrl,
} from '@campus-mall/shared'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@campus-mall/ui/components/avatar'
import { BrandMark } from '@campus-mall/ui/components/brand-mark'
import { Button } from '@campus-mall/ui/components/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@campus-mall/ui/components/dropdown-menu'
import { StoreStatusBadge } from '@campus-mall/ui/components/store-status-badge'
import { PRISM_SPRING } from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import {
  ClipboardList,
  Home,
  LogOut,
  MapPin,
  ShoppingBag,
  UserRound,
  Wallet,
} from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { StoreNoticeBar } from '@/app/StoreNoticeBar'
import { AiAssistantWidget } from '@/features/ai/components/AiAssistantWidget'
import { useLogout } from '@/features/auth/hooks'
import { useCart } from '@/features/cart/queries'
import { useStoreInfo } from '@/features/store/queries'
import { useAuthStore } from '@/lib/runtime'

const NAV_ITEMS = [
  { to: '/', label: '首页', icon: Home, requireAuth: false },
  { to: '/orders', label: '订单', icon: ClipboardList, requireAuth: true },
  { to: '/wallet', label: '钱包', icon: Wallet, requireAuth: true },
  { to: '/profile', label: '个人中心', icon: UserRound, requireAuth: true },
] as const

export function CustomerShell() {
  const location = useLocation()
  const session = useAuthStore((state) => state.session)
  const { data: store } = useStoreInfo()
  const { data: cart } = useCart({ silentError: true })
  const logout = useLogout('/')

  const account = session?.account
  const avatarSrc = resolveMediaUrl(account?.avatar_path ?? '')
  const cartCount = account ? (cart?.total_quantity ?? 0) : 0
  const cartBadgeLabel =
    cartCount > CART_RULES.badgeMaxCount
      ? `${CART_RULES.badgeMaxCount}+`
      : String(cartCount)
  const visibleNav = NAV_ITEMS.filter((item) => !item.requireAuth || Boolean(account))

  return (
    <div className="prism-canvas flex min-h-screen flex-col">
      {/* 悬浮 Liquid Glass 导航胶囊 */}
      <header className="sticky top-0 z-40 px-4 pt-3 sm:px-6 sm:pt-4">
        <div className="glass-nav mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 rounded-full px-3 sm:h-16 sm:px-4">
          <div className="flex min-w-0 items-center gap-3 sm:gap-5">
            <Link
              to="/"
              className="rounded-full py-1 pl-1 pr-2 transition-opacity hover:opacity-90"
              aria-label="Campus Mall 首页"
            >
              <BrandMark size="md" variant="web" />
            </Link>

            <nav className="hidden items-center gap-1 sm:flex" aria-label="主导航">
              {visibleNav.map((item) => {
                const Icon = item.icon
                const active =
                  item.to === '/'
                    ? location.pathname === '/'
                    : location.pathname.startsWith(item.to)

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className="relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors"
                  >
                    {active && (
                      <motion.span
                        layoutId="web-nav-pill"
                        transition={PRISM_SPRING.indicator}
                        className="absolute inset-0 rounded-full bg-white/90 shadow-sm ring-1 ring-primary/15"
                      />
                    )}
                    <Icon
                      className={`relative z-10 size-3.5 ${
                        active ? 'text-primary' : 'text-muted-foreground'
                      }`}
                    />
                    <span
                      className={`relative z-10 ${
                        active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {item.label}
                    </span>
                  </NavLink>
                )
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {store && (
              <StoreStatusBadge
                status={store.status}
                className="hidden md:inline-flex"
              />
            )}

            <Link
              to="/cart"
              aria-label={cartCount > 0 ? `购物车，共 ${cartCount} 件商品` : '购物车'}
              className="relative flex size-9 items-center justify-center rounded-full border border-white/80 bg-white/75 text-foreground shadow-sm transition hover:bg-white hover:text-primary"
            >
              <ShoppingBag className="size-4" />
              {cartCount > 0 && (
                <span className="font-mono-num absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
                  {cartBadgeLabel}
                </span>
              )}
            </Link>

            {account ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="账号菜单"
                    className="flex items-center gap-2 rounded-full border border-white/80 bg-white/75 p-1 pr-3 text-sm font-medium text-foreground shadow-sm transition hover:bg-white"
                  >
                    <Avatar className="size-7 ring-1 ring-primary/15">
                      {avatarSrc && <AvatarImage src={avatarSrc} alt={account.nickname} />}
                      <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                        {getAccountInitials(account.nickname, account.username)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="max-w-24 truncate sm:max-w-32">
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
                    <Link to="/profile">
                      <UserRound className="size-4 text-primary" />
                      个人中心
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="rounded-xl px-2.5 py-2">
                    <Link to="/orders">
                      <ClipboardList className="size-4 text-primary" />
                      我的订单
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="rounded-xl px-2.5 py-2">
                    <Link to="/wallet">
                      <Wallet className="size-4 text-primary" />
                      我的钱包
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="rounded-xl px-2.5 py-2">
                    <Link to="/addresses">
                      <MapPin className="size-4 text-primary" />
                      收货地址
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
            ) : (
              <div className="flex items-center gap-1.5">
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="rounded-full px-3.5 text-muted-foreground hover:bg-white/75 hover:text-foreground"
                >
                  <Link to="/login">登录</Link>
                </Button>
                <Button
                  asChild
                  size="sm"
                  className="prism-primary-btn prism-glint rounded-full border-0 px-4 font-medium"
                >
                  <Link to="/register">注册</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      <StoreNoticeBar notice={store?.notice} />

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-9">
        <Outlet />
      </main>

      <footer className="relative z-10 mt-auto px-4 pb-6 pt-2 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 rounded-2xl border border-white/60 bg-white/45 px-5 py-4 text-xs text-muted-foreground backdrop-blur-md sm:flex-row sm:items-center">
          <BrandMark size="sm" variant="web" />
          {store && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {store.business_hours && (
                <span>营业时间 {store.business_hours}</span>
              )}
              {store.pickup_address && (
                <span>自提点 {store.pickup_address}</span>
              )}
              {store.contact_phone && (
                <span className="font-mono-num">{store.contact_phone}</span>
              )}
            </div>
          )}
        </div>
      </footer>
      <AiAssistantWidget />
    </div>
  )
}

import {
  formatDateTime,
  getAccountInitials,
  resolveMediaUrl,
} from '@campus-mall/shared'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@campus-mall/ui/components/avatar'
import { Button } from '@campus-mall/ui/components/button'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@campus-mall/ui/components/tabs'
import {
  prismRiseVariants,
  prismStaggerContainer,
} from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import {
  CalendarDays,
  ClipboardList,
  LockKeyhole,
  MapPin,
  UserRound,
  Wallet,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { AccountSecurity } from '@/features/account/components/AccountSecurity'
import { ProfileForm } from '@/features/account/components/ProfileForm'
import { useAuthStore } from '@/lib/runtime'

export function ProfilePage() {
  const account = useAuthStore((state) => state.session?.account)
  const [searchParams] = useSearchParams()

  if (!account) {
    return null
  }

  const avatarSrc = resolveMediaUrl(account.avatar_path)
  const defaultTab =
    searchParams.get('tab') === 'security' ? 'security' : 'profile'

  return (
    <motion.div
      variants={prismStaggerContainer}
      initial="hidden"
      animate="visible"
      className="mx-auto max-w-3xl space-y-5"
    >
      {/* 顶部个人棱镜名片 */}
      <motion.section
        variants={prismRiseVariants(14)}
        className="glass-card prism-edge relative overflow-hidden rounded-[2rem] p-6 sm:p-7"
      >
        <div
          className="pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(59,130,246,0.22) 0%, transparent 72%)',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar className="size-16 ring-2 ring-white shadow-md">
            {avatarSrc && (
              <AvatarImage src={avatarSrc} alt={account.nickname} />
            )}
            <AvatarFallback className="bg-primary/10 text-lg font-semibold text-primary">
              {getAccountInitials(account.nickname, account.username)}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1 space-y-1.5">
            <h1 className="font-display truncate text-2xl font-bold tracking-tight text-foreground">
              {account.nickname || account.username}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="font-mono-num">@{account.username}</span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5" />
                加入于 {formatDateTime(account.created_at)}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              asChild
              variant="outline"
              size="sm"
              className="rounded-full border-white/90 bg-white/80 px-4 hover:bg-white"
            >
              <Link to="/orders">
                <ClipboardList className="size-4 text-primary" />
                我的订单
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="rounded-full border-white/90 bg-white/80 px-4 hover:bg-white"
            >
              <Link to="/wallet">
                <Wallet className="size-4 text-primary" />
                我的钱包
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="rounded-full border-white/90 bg-white/80 px-4 hover:bg-white"
            >
              <Link to="/addresses">
                <MapPin className="size-4 text-primary" />
                收货地址
              </Link>
            </Button>
          </div>
        </div>
      </motion.section>

      {/* 资料与安全双标签卡 */}
      <motion.section
        variants={prismRiseVariants(14)}
        className="glass-card rounded-[2rem] p-5 sm:p-7"
      >
        <Tabs defaultValue={defaultTab} className="space-y-6">
          <TabsList className="h-11 rounded-full border border-white/80 bg-white/65 p-1">
            <TabsTrigger
              value="profile"
              className="rounded-full px-4 text-sm data-[state=active]:bg-white data-[state=active]:text-foreground data-[state=active]:shadow-sm"
            >
              <UserRound className="size-4" />
              基本资料
            </TabsTrigger>
            <TabsTrigger
              value="security"
              className="rounded-full px-4 text-sm data-[state=active]:bg-white data-[state=active]:text-foreground data-[state=active]:shadow-sm"
            >
              <LockKeyhole className="size-4" />
              账号安全
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="mt-0">
            <ProfileForm />
          </TabsContent>
          <TabsContent value="security" className="mt-0">
            <AccountSecurity account={account} />
          </TabsContent>
        </Tabs>
      </motion.section>
    </motion.div>
  )
}

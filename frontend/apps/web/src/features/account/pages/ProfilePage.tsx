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
import { Badge } from '@campus-mall/ui/components/badge'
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
import { CalendarDays, LockKeyhole, UserRound } from 'lucide-react'
import { ProfileForm } from '@/features/account/components/ProfileForm'
import { SecurityForm } from '@/features/account/components/SecurityForm'
import { useAuthStore } from '@/lib/runtime'

export function ProfilePage() {
  const account = useAuthStore((state) => state.session?.account)

  if (!account) {
    return null
  }

  const avatarSrc = resolveMediaUrl(account.avatar_path)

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
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display truncate text-2xl font-bold tracking-tight text-foreground">
                {account.nickname || account.username}
              </h1>
              <Badge
                variant="secondary"
                className="rounded-full border border-primary/15 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary"
              >
                校园会员
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="font-mono-num">@{account.username}</span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5" />
                加入于 {formatDateTime(account.created_at)}
              </span>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 资料与安全双标签卡 */}
      <motion.section
        variants={prismRiseVariants(14)}
        className="glass-card rounded-[2rem] p-5 sm:p-7"
      >
        <Tabs defaultValue="profile" className="space-y-6">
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
            <SecurityForm />
          </TabsContent>
        </Tabs>
      </motion.section>
    </motion.div>
  )
}

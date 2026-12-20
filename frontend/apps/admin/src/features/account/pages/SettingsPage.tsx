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

export function SettingsPage() {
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
      className="max-w-3xl space-y-4"
    >
      <motion.section
        variants={prismRiseVariants(12)}
        className="solid-panel flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:p-6"
      >
        <Avatar className="size-14 ring-2 ring-slate-100">
          {avatarSrc && (
            <AvatarImage src={avatarSrc} alt={account.nickname} />
          )}
          <AvatarFallback className="bg-slate-900 text-base font-semibold text-white">
            {getAccountInitials(account.nickname, account.username)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display truncate text-xl font-bold text-foreground">
              {account.nickname || account.username}
            </h2>
            <Badge className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-medium text-sky-300 hover:bg-slate-900">
              {account.role}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="font-mono-num">@{account.username}</span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3.5" />
              创建于 {formatDateTime(account.created_at)}
            </span>
          </div>
        </div>
      </motion.section>

      <motion.section
        variants={prismRiseVariants(12)}
        className="solid-panel rounded-2xl p-5 sm:p-6"
      >
        <Tabs defaultValue="profile" className="space-y-5">
          <TabsList className="h-10 rounded-full bg-muted/80 p-1">
            <TabsTrigger
              value="profile"
              className="rounded-full px-4 text-sm data-[state=active]:bg-white data-[state=active]:text-foreground data-[state=active]:shadow-xs"
            >
              <UserRound className="size-4" />
              基本资料
            </TabsTrigger>
            <TabsTrigger
              value="security"
              className="rounded-full px-4 text-sm data-[state=active]:bg-white data-[state=active]:text-foreground data-[state=active]:shadow-xs"
            >
              <LockKeyhole className="size-4" />
              安全设置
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

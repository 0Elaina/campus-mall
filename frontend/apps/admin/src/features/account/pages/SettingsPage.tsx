import {
  formatDate,
  getAccountInitials,
  resolveMediaUrl,
} from '@campus-mall/shared'
import { Avatar, AvatarFallback, AvatarImage } from '@campus-mall/ui/components/avatar'
import { Badge } from '@campus-mall/ui/components/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@campus-mall/ui/components/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@campus-mall/ui/components/tabs'
import { motion } from 'framer-motion'
import { ShieldCheck, UserRound } from 'lucide-react'
import { useAuthStore } from '@/lib/runtime'
import { ProfileForm } from '../components/ProfileForm'
import { SecurityForm } from '../components/SecurityForm'

export function SettingsPage() {
  const account = useAuthStore((state) => state.session?.account)

  if (!account) {
    return null
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
      className="flex max-w-4xl flex-col gap-6"
    >
      <Card className="surface-card rounded-3xl">
        <CardContent className="flex items-center gap-4 p-6">
          <Avatar className="size-14 border border-border/70">
            <AvatarImage
              src={resolveMediaUrl(account.avatar_path)}
              alt={account.nickname}
            />
            <AvatarFallback className="bg-primary-soft text-base font-semibold text-primary">
              {getAccountInitials(account.nickname, account.username)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-semibold text-foreground">
                {account.nickname}
              </h2>
              <Badge variant="outline" className="rounded-full text-[11px]">
                {account.role}
              </Badge>
            </div>
            <p className="text-xs tabular-num text-muted-foreground">
              @{account.username} · 创建于 {formatDate(account.created_at)}
            </p>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="profile" className="w-full space-y-4">
        <TabsList className="h-11 rounded-full border border-border/70 bg-secondary/75 p-1">
          <TabsTrigger
            value="profile"
            className="rounded-full px-5 text-sm data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs"
          >
            <UserRound className="mr-1.5 size-4" />
            个人资料
          </TabsTrigger>
          <TabsTrigger
            value="security"
            className="rounded-full px-5 text-sm data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs"
          >
            <ShieldCheck className="mr-1.5 size-4" />
            安全设置
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-0">
          <Card className="surface-card rounded-3xl">
            <CardHeader>
              <CardTitle className="text-base">基本资料</CardTitle>
              <CardDescription>
                修改管理员显示昵称或更换个人头像。
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ProfileForm account={account} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="mt-0">
          <Card className="surface-card rounded-3xl">
            <CardHeader>
              <CardTitle className="text-base">修改登录密码</CardTitle>
              <CardDescription>
                更新管理后台登录密码，保障门店运营安全。
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SecurityForm />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </motion.div>
  )
}

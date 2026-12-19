import {
  formatDate,
  getAccountInitials,
  resolveMediaUrl,
} from '@campus-mall/shared'
import { Avatar, AvatarFallback, AvatarImage } from '@campus-mall/ui/components/avatar'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@campus-mall/ui/components/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@campus-mall/ui/components/tabs'
import { motion } from 'framer-motion'
import { LogOut, ShieldCheck, UserRound } from 'lucide-react'
import { useLogout } from '@/features/auth/hooks'
import { useAuthStore } from '@/lib/runtime'
import { ProfileForm } from '../components/ProfileForm'
import { SecurityForm } from '../components/SecurityForm'

export function ProfilePage() {
  const account = useAuthStore((state) => state.session?.account)
  const logout = useLogout('/')

  if (!account) {
    return null
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
      className="mx-auto flex w-full max-w-4xl flex-col gap-6"
    >
      <div className="space-y-1.5">
        <p className="eyebrow text-primary">Account · Profile</p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          个人中心
        </h1>
        <p className="text-sm text-muted-foreground">
          管理你的头像、昵称与账号安全设置。
        </p>
      </div>

      <Card className="surface-card rounded-3xl">
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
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
                <Badge className="rounded-full bg-primary-soft text-[11px] font-medium text-primary hover:bg-primary-soft">
                  校园会员
                </Badge>
              </div>
              <p className="text-xs tabular-num text-muted-foreground">
                @{account.username} · 加入于 {formatDate(account.created_at)}
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
            className="pressable w-fit rounded-full text-muted-foreground hover:border-destructive/30 hover:bg-destructive-soft hover:text-destructive"
          >
            <LogOut className="mr-1.5 size-3.5" />
            退出登录
          </Button>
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
                更新后的头像与昵称会立即同步到顶部导航与后续订单记录。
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
                定期更换密码，保护你的模拟代币余额与个人订单信息。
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

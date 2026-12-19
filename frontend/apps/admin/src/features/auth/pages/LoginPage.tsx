import { useState } from 'react'
import { cn, resolveSafeRedirect } from '@campus-mall/shared'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Clock,
  Eye,
  EyeOff,
  LayoutDashboard,
  Loader2,
  MapPin,
  ShieldCheck,
} from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useStoreInfo } from '@/features/store/queries'
import { authApi, useAuthStore } from '@/lib/runtime'
import { loginSchema, type LoginFormValues } from '../schemas'

export function LoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const setSession = useAuthStore((state) => state.setSession)
  const { data: store, isLoading: storeLoading, isError: storeError } = useStoreInfo()

  const storeName = store?.name || '校园便利店'
  const isOpen = store?.status === 'OPEN'
  const renderStoreValue = (value?: string, className?: string) => {
    if (storeLoading) {
      return <Skeleton className="ml-auto h-3.5 w-24" />
    }
    if (storeError) {
      return <span className="ml-auto text-muted-foreground">暂未获取</span>
    }
    return (
      <span className={cn('ml-auto truncate text-right', className)}>
        {value?.trim() || '暂未配置'}
      </span>
    )
  }

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  })

  const loginMutation = useMutation({
    mutationFn: (values: LoginFormValues) => authApi.loginAdmin(values),
  })

  const onSubmit = (values: LoginFormValues) => {
    loginMutation.mutate(values, {
      onSuccess: (session) => {
        if (useAuthStore.getState().session) {
          return
        }
        setSession(session)
        toast.success(`欢迎进入工作台，${session.account.nickname}`)
        const state = location.state as { from?: unknown } | null
        void navigate(resolveSafeRedirect(state?.from, '/'), { replace: true })
      },
    })
  }

  return (
    <main className="canvas-paper flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="surface-card grid w-full max-w-[920px] overflow-hidden rounded-[1.75rem] lg:grid-cols-[1.05fr_1fr]"
      >
        <section className="relative hidden flex-col justify-between overflow-hidden bg-[linear-gradient(155deg,#e9f3ed_0%,#f6f3eb_55%,#f6ece3_100%)] p-10 lg:flex">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-primary/14 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -left-12 size-56 rounded-full bg-citrus/12 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(31,36,33,0.06)_1px,transparent_1px)] [background-size:20px_20px] [mask-image:linear-gradient(to_bottom,black,transparent_88%)]"
          />

          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex size-10 items-center justify-center rounded-2xl bg-foreground text-background shadow-sm">
                <LayoutDashboard className="size-5" />
              </span>
              <div className="leading-none">
                <p className="text-sm font-semibold text-foreground">
                  {storeName}
                </p>
                <p className="eyebrow mt-1 text-[9px]">Admin Console</p>
              </div>
            </div>

            {store && (
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full border-white/70 bg-white/75 px-3 py-1 text-[11px] font-medium shadow-xs backdrop-blur-sm',
                  isOpen ? 'text-primary' : 'text-muted-foreground',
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

          <div className="relative my-10 space-y-5">
            <p className="eyebrow text-primary">Store Workspace</p>
            <h2 className="text-3xl font-semibold leading-[1.25] tracking-tight text-foreground">
              清晰克制的
              <br />
              门店经营控制台。
            </h2>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              统一管理店铺营业状态、商品库存、订单履约、模拟代币流水与 C 端账号。
            </p>
          </div>

          <div className="relative space-y-2.5 rounded-2xl border border-white/80 bg-white/65 p-4 text-xs text-muted-foreground shadow-xs backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <Clock className="size-3.5 shrink-0 text-primary" />
              <span className="font-medium text-foreground">营业时段</span>
              {renderStoreValue(store?.business_hours, 'tabular-num')}
            </div>
            <div className="flex items-center gap-2.5">
              <MapPin className="size-3.5 shrink-0 text-citrus-strong" />
              <span className="font-medium text-foreground">自提地点</span>
              {renderStoreValue(store?.pickup_address)}
            </div>
          </div>
        </section>

        <section className="flex flex-col justify-center bg-card/95 p-7 sm:p-10">
          <div className="mb-7 space-y-2">
            <div className="mb-4 flex items-center justify-between lg:hidden">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-xl bg-foreground text-background">
                  <LayoutDashboard className="size-4" />
                </span>
                <span className="text-sm font-semibold text-foreground">
                  {storeName}
                </span>
              </div>
              <Badge variant="outline" className="rounded-full">
                B 端
              </Badge>
            </div>
            <p className="eyebrow text-primary">Console · Sign In</p>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              管理后台登录
            </h1>
            <p className="text-sm text-muted-foreground">
              仅限 B 端管理员账号登录，与 C 端商城会话完全隔离。
            </p>
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-4"
            noValidate
          >
            <div className="space-y-1.5">
              <Label htmlFor="admin-username">管理员用户名</Label>
              <Input
                id="admin-username"
                autoComplete="username"
                placeholder="请输入管理员用户名"
                className="h-10 rounded-xl bg-background/60"
                aria-invalid={Boolean(errors.username)}
                {...register('username')}
              />
              {errors.username && (
                <p className="text-xs text-destructive">
                  {errors.username.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="admin-password">密码</Label>
              <div className="relative">
                <Input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="请输入密码"
                  className="h-10 rounded-xl bg-background/60 pr-10"
                  aria-invalid={Boolean(errors.password)}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? '隐藏密码' : '显示密码'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-destructive">
                  {errors.password.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={loginMutation.isPending}
              className="pressable mt-2 h-10 w-full rounded-xl font-medium"
            >
              {loginMutation.isPending && (
                <Loader2 className="mr-2 size-4 animate-spin" />
              )}
              进入工作台
            </Button>
          </form>

          <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-primary" />
            <span>管理员账号由系统启动引导配置</span>
          </div>
        </section>
      </motion.div>
    </main>
  )
}

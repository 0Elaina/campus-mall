import { useState } from 'react'
import { resolveSafeRedirect } from '@campus-mall/shared'
import { BrandMark } from '@campus-mall/ui/components/brand-mark'
import { Button } from '@campus-mall/ui/components/button'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import { PrismScene } from '@campus-mall/ui/components/prism-scene'
import { PRISM_EASE } from '@campus-mall/ui/lib/motion'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Eye, EyeOff, Loader2, Shield } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { loginSchema, type LoginFormValues } from '@/features/auth/schemas'
import { authApi, useAuthStore } from '@/lib/runtime'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const setSession = useAuthStore((state) => state.setSession)
  const [showPassword, setShowPassword] = useState(false)

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  })

  const loginMutation = useMutation({
    mutationFn: (values: LoginFormValues) => authApi.loginAdmin(values),
    onSuccess: (session) => {
      setSession(session)
      toast.success(`欢迎进入后台，${session.account.nickname || session.account.username}`)
      const state = location.state as { from?: unknown } | null
      void navigate(resolveSafeRedirect(state?.from, '/'), { replace: true })
    },
  })

  const handleSubmit = form.handleSubmit((values) => {
    loginMutation.mutate(values)
  })

  return (
    <main className="prism-canvas-admin relative flex min-h-screen items-center justify-center overflow-hidden p-4 sm:p-6">
      {/* 克制光学棱镜背光层 */}
      <div className="pointer-events-none fixed inset-0 flex items-center justify-center opacity-55">
        <div className="h-[680px] w-[680px]">
          <PrismScene variant="compact" />
        </div>
      </div>

      <motion.section
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: PRISM_EASE.enter }}
        className="glass-panel prism-edge relative z-10 w-full max-w-[420px] rounded-[2rem] p-7 sm:p-9"
      >
        <div className="mb-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <BrandMark size="md" variant="admin" />
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-medium tracking-wide text-sky-300">
              <Shield className="size-3" />
              Admin
            </span>
          </div>

          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
              管理后台登录
            </h1>
            <p className="text-sm text-muted-foreground">
              仅限管理员账号登录并管理门店业务
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="admin-username">管理员用户名</Label>
            <Input
              id="admin-username"
              autoComplete="username"
              placeholder="请输入管理员用户名"
              className="h-11 rounded-xl border-input/80 bg-white/90 px-3.5 focus-visible:bg-white"
              aria-invalid={Boolean(form.formState.errors.username)}
              {...form.register('username')}
            />
            {form.formState.errors.username && (
              <p className="text-xs text-destructive">
                {form.formState.errors.username.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="admin-password">登录密码</Label>
            <div className="relative">
              <Input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="请输入登录密码"
                className="h-11 rounded-xl border-input/80 bg-white/90 pl-3.5 pr-10 focus-visible:bg-white"
                aria-invalid={Boolean(form.formState.errors.password)}
                {...form.register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
            {form.formState.errors.password && (
              <p className="text-xs text-destructive">
                {form.formState.errors.password.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            disabled={loginMutation.isPending}
            className="prism-primary-btn prism-glint mt-2 h-11 w-full rounded-full border-0 text-sm font-semibold"
          >
            {loginMutation.isPending && (
              <Loader2 className="size-4 animate-spin" />
            )}
            进入工作台
          </Button>
        </form>

        <p className="font-mono-num mt-6 text-center text-[11px] tracking-[0.14em] text-muted-foreground">
          CAMPUS MALL · ADMIN CONSOLE
        </p>
      </motion.section>
    </main>
  )
}

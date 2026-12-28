import { useState } from 'react'
import {
  applyAuthSessionIfSignedOut,
  resolveSafeRedirect,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { AuthSplitCard } from '@/features/auth/components/AuthSplitCard'
import { OAuthButtons } from '@/features/auth/components/OAuthButtons'
import { loginSchema, type LoginFormValues } from '@/features/auth/schemas'
import { authApi, useAuthStore } from '@/lib/runtime'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as { from?: unknown } | null
  const returnTo = resolveSafeRedirect(state?.from, '/')
  const [showPassword, setShowPassword] = useState(false)

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  })

  const loginMutation = useMutation({
    mutationFn: (values: LoginFormValues) => authApi.loginUser(values),
  })

  const handleSubmit = form.handleSubmit((values) => {
    loginMutation.mutate(values, {
      onSuccess: (session) => {
        if (!applyAuthSessionIfSignedOut(useAuthStore, session)) {
          return
        }
        toast.success(
          `欢迎回来，${session.account.nickname || session.account.username}`,
        )
        void navigate(returnTo, { replace: true })
      },
    })
  })

  return (
    <AuthSplitCard
      title="登录"
      footer={
        <>
          还没有账号？{' '}
          <Link
            to="/register"
            state={location.state}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            立即注册
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        <OAuthButtons purpose="login" returnTo={returnTo} />
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="login-username">用户名</Label>
          <Input
            id="login-username"
            autoComplete="username"
            placeholder="请输入用户名"
            className="h-11 rounded-xl border-input/80 bg-white/85 px-3.5 shadow-xs transition focus-visible:bg-white"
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
          <Label htmlFor="login-password">密码</Label>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="请输入密码"
              className="h-11 rounded-xl border-input/80 bg-white/85 pl-3.5 pr-10 shadow-xs transition focus-visible:bg-white"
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
          登录
        </Button>
        </form>
      </div>
    </AuthSplitCard>
  )
}

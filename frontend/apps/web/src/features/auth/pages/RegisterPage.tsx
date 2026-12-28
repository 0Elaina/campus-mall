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
import {
  registerSchema,
  type RegisterFormValues,
} from '@/features/auth/schemas'
import { authApi, useAuthStore } from '@/lib/runtime'

export function RegisterPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as { from?: unknown } | null
  const returnTo = resolveSafeRedirect(state?.from, '/')
  const [showPassword, setShowPassword] = useState(false)

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: '',
      nickname: '',
      password: '',
      confirmPassword: '',
    },
  })

  const registerMutation = useMutation({
    mutationFn: (values: RegisterFormValues) =>
      authApi.register({
        username: values.username,
        password: values.password,
        nickname: values.nickname || undefined,
      }),
  })

  const handleSubmit = form.handleSubmit((values) => {
    registerMutation.mutate(values, {
      onSuccess: (session) => {
        if (!applyAuthSessionIfSignedOut(useAuthStore, session)) {
          return
        }
        toast.success('注册成功，已自动登录')
        void navigate(returnTo, { replace: true })
      },
    })
  })

  return (
    <AuthSplitCard
      title="注册账号"
      footer={
        <>
          已有账号？{' '}
          <Link
            to="/login"
            state={location.state}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            直接登录
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        <OAuthButtons purpose="register" returnTo={returnTo} />
        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="reg-username">用户名</Label>
            <Input
              id="reg-username"
              autoComplete="username"
              placeholder="4~32 位字母或数字"
              className="h-10.5 rounded-xl border-input/80 bg-white/85 px-3.5 focus-visible:bg-white"
              aria-invalid={Boolean(form.formState.errors.username)}
              {...form.register('username')}
            />
            {form.formState.errors.username && (
              <p className="text-xs text-destructive">
                {form.formState.errors.username.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-nickname">昵称（可选）</Label>
            <Input
              id="reg-nickname"
              autoComplete="nickname"
              placeholder="展示名称"
              className="h-10.5 rounded-xl border-input/80 bg-white/85 px-3.5 focus-visible:bg-white"
              aria-invalid={Boolean(form.formState.errors.nickname)}
              {...form.register('nickname')}
            />
            {form.formState.errors.nickname && (
              <p className="text-xs text-destructive">
                {form.formState.errors.nickname.message}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-password">密码</Label>
          <div className="relative">
            <Input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="6~64 位可见字符"
              className="h-10.5 rounded-xl border-input/80 bg-white/85 pl-3.5 pr-10 focus-visible:bg-white"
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

        <div className="space-y-1.5">
          <Label htmlFor="reg-confirm">确认密码</Label>
          <Input
            id="reg-confirm"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="请再次输入密码"
            className="h-10.5 rounded-xl border-input/80 bg-white/85 px-3.5 focus-visible:bg-white"
            aria-invalid={Boolean(form.formState.errors.confirmPassword)}
            {...form.register('confirmPassword')}
          />
          {form.formState.errors.confirmPassword && (
            <p className="text-xs text-destructive">
              {form.formState.errors.confirmPassword.message}
            </p>
          )}
        </div>

        <Button
          type="submit"
          disabled={registerMutation.isPending}
          className="prism-primary-btn prism-glint mt-2 h-11 w-full rounded-full border-0 text-sm font-semibold"
        >
          {registerMutation.isPending && (
            <Loader2 className="size-4 animate-spin" />
          )}
          注册
        </Button>
        </form>
      </div>
    </AuthSplitCard>
  )
}

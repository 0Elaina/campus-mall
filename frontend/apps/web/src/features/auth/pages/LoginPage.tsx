import { useState } from 'react'
import { resolveSafeRedirect } from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useStoreInfo } from '@/features/store/queries'
import { authApi, useAuthStore } from '@/lib/runtime'
import { AuthSplitCard } from '../components/AuthSplitCard'
import { loginSchema, type LoginFormValues } from '../schemas'

export function LoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const setSession = useAuthStore((state) => state.setSession)
  const { data: store, isLoading: storeLoading, isError: storeError } = useStoreInfo()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  })

  const loginMutation = useMutation({
    mutationFn: (values: LoginFormValues) => authApi.loginUser(values),
  })

  const onSubmit = (values: LoginFormValues) => {
    loginMutation.mutate(values, {
      onSuccess: (session) => {
        if (useAuthStore.getState().session) {
          return
        }
        setSession(session)
        toast.success(`欢迎回来，${session.account.nickname}`)
        const state = location.state as { from?: unknown } | null
        void navigate(resolveSafeRedirect(state?.from, '/'), { replace: true })
      },
    })
  }

  return (
    <AuthSplitCard
      eyebrow="Sign In"
      title="欢迎回到校园便利店"
      description="登录你的 C 端账号，管理个人资料与后续购物订单。"
      store={store}
      storeLoading={storeLoading}
      storeError={storeError}
      footer={
        <>
          还没有账号？{' '}
          <Link
            to="/register"
            state={location.state}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            立即注册
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="login-username">用户名</Label>
          <Input
            id="login-username"
            autoComplete="username"
            placeholder="请输入用户名"
            className="h-10 rounded-xl bg-background/60"
            aria-invalid={Boolean(errors.username)}
            {...register('username')}
          />
          {errors.username && (
            <p className="text-xs text-destructive">{errors.username.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="login-password">密码</Label>
          <div className="relative">
            <Input
              id="login-password"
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
            <p className="text-xs text-destructive">{errors.password.message}</p>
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
          登录
        </Button>
      </form>
    </AuthSplitCard>
  )
}

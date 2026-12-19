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
import { registerSchema, type RegisterFormValues } from '../schemas'

export function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const setSession = useAuthStore((state) => state.setSession)
  const { data: store, isLoading: storeLoading, isError: storeError } = useStoreInfo()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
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

  const onSubmit = (values: RegisterFormValues) => {
    registerMutation.mutate(values, {
      onSuccess: (session) => {
        if (useAuthStore.getState().session) {
          return
        }
        setSession(session)
        toast.success('注册成功，已自动登录')
        const state = location.state as { from?: unknown } | null
        void navigate(resolveSafeRedirect(state?.from, '/'), { replace: true })
      },
    })
  }

  return (
    <AuthSplitCard
      eyebrow="Create Account"
      title="创建校园便利店账号"
      description="几秒钟开启账户，享受便捷的宿舍配送与到店自提体验。"
      store={store}
      storeLoading={storeLoading}
      storeError={storeError}
      footer={
        <>
          已有账号？{' '}
          <Link
            to="/login"
            state={location.state}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            直接登录
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="register-username">用户名</Label>
          <Input
            id="register-username"
            autoComplete="username"
            placeholder="4~32 位字母、数字或常见符号"
            className="h-10 rounded-xl bg-background/60"
            aria-invalid={Boolean(errors.username)}
            {...register('username')}
          />
          {errors.username && (
            <p className="text-xs text-destructive">{errors.username.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="register-nickname">
            昵称{' '}
            <span className="font-normal text-muted-foreground">（选填）</span>
          </Label>
          <Input
            id="register-nickname"
            autoComplete="nickname"
            placeholder="留空时默认与用户名一致"
            className="h-10 rounded-xl bg-background/60"
            aria-invalid={Boolean(errors.nickname)}
            {...register('nickname')}
          />
          {errors.nickname && (
            <p className="text-xs text-destructive">{errors.nickname.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="register-password">密码</Label>
          <div className="relative">
            <Input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="6~64 位字母、数字或常见符号"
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

        <div className="space-y-1.5">
          <Label htmlFor="register-confirm-password">确认密码</Label>
          <Input
            id="register-confirm-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="请再次输入密码"
            className="h-10 rounded-xl bg-background/60"
            aria-invalid={Boolean(errors.confirmPassword)}
            {...register('confirmPassword')}
          />
          {errors.confirmPassword && (
            <p className="text-xs text-destructive">
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        <Button
          type="submit"
          disabled={registerMutation.isPending}
          className="pressable mt-2 h-10 w-full rounded-xl font-medium"
        >
          {registerMutation.isPending && (
            <Loader2 className="mr-2 size-4 animate-spin" />
          )}
          注册并登录
        </Button>
      </form>
    </AuthSplitCard>
  )
}

import { Button } from '@campus-mall/ui/components/button'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Loader2, ShieldAlert } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { accountApi, clearLocalSession, useAuthStore } from '@/lib/runtime'
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from '../schemas'

export function SecurityForm() {
  const navigate = useNavigate()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { oldPassword: '', newPassword: '', confirmPassword: '' },
  })

  const passwordMutation = useMutation({
    mutationFn: async (values: ChangePasswordFormValues) => {
      const initialState = useAuthStore.getState()
      const startedAccountId = initialState.session?.account.id
      const startedSessionKey = initialState.sessionKey
      await accountApi.changePassword({
        old_password: values.oldPassword,
        new_password: values.newPassword,
      })
      return { startedAccountId, startedSessionKey }
    },
    onSuccess: ({ startedAccountId, startedSessionKey }) => {
      const current = useAuthStore.getState()
      const sameSession =
        current.session?.account.id === startedAccountId &&
        current.sessionKey === startedSessionKey
      if (!sameSession) {
        toast.success('密码已修改，原会话将在刷新或令牌过期后失效')
        return
      }
      clearLocalSession()
      toast.success('密码已修改，请使用新密码重新登录')
      void navigate('/login', { replace: true })
    },
  })

  return (
    <div className="max-w-md space-y-5">
      <div className="flex items-start gap-3 rounded-2xl border border-warning/25 bg-warning-soft/80 p-3.5 text-xs leading-relaxed text-foreground">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" />
        <p>修改密码后，本机将退出并需要重新登录；其他管理端设备的刷新令牌会立即吊销，已签发的短期访问令牌在过期前仍可使用。</p>
      </div>

      <form
        onSubmit={handleSubmit((values) => passwordMutation.mutate(values))}
        className="space-y-4"
        noValidate
      >
        <div className="space-y-1.5">
          <Label htmlFor="admin-old-password">当前密码</Label>
          <Input
            id="admin-old-password"
            type="password"
            autoComplete="current-password"
            placeholder="请输入当前登录密码"
            className="h-10 rounded-xl bg-background/60"
            aria-invalid={Boolean(errors.oldPassword)}
            {...register('oldPassword')}
          />
          {errors.oldPassword && (
            <p className="text-xs text-destructive">
              {errors.oldPassword.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="admin-new-password">新密码</Label>
          <Input
            id="admin-new-password"
            type="password"
            autoComplete="new-password"
            placeholder="6~64 位字母、数字或常见符号"
            className="h-10 rounded-xl bg-background/60"
            aria-invalid={Boolean(errors.newPassword)}
            {...register('newPassword')}
          />
          {errors.newPassword && (
            <p className="text-xs text-destructive">
              {errors.newPassword.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="admin-confirm-new-password">确认新密码</Label>
          <Input
            id="admin-confirm-new-password"
            type="password"
            autoComplete="new-password"
            placeholder="请再次输入新密码"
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

        <div className="pt-1">
          <Button
            type="submit"
            disabled={passwordMutation.isPending}
            className="pressable rounded-full px-6"
          >
            {passwordMutation.isPending && (
              <Loader2 className="mr-2 size-4 animate-spin" />
            )}
            更新密码
          </Button>
        </div>
      </form>
    </div>
  )
}

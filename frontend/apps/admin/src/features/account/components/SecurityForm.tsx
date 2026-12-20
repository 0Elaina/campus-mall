import { Button } from '@campus-mall/ui/components/button'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { KeyRound, Loader2, ShieldAlert } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from '@/features/account/schemas'
import { accountApi, clearLocalSession, http, useAuthStore } from '@/lib/runtime'

export function SecurityForm() {
  const navigate = useNavigate()

  const form = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      oldPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  })

  const passwordMutation = useMutation({
    mutationFn: async (values: ChangePasswordFormValues) => {
      const started = useAuthStore.getState()
      const startedAccountId = started.session?.account.id
      const startedSessionKey = started.sessionKey

      await accountApi.changePassword({
        old_password: values.oldPassword,
        new_password: values.newPassword,
      })
      await http.waitForPendingRefresh()
      return { startedAccountId, startedSessionKey }
    },
    onSuccess: ({ startedAccountId, startedSessionKey }) => {
      const current = useAuthStore.getState()
      if (
        current.session?.account.id === startedAccountId &&
        current.sessionKey === startedSessionKey
      ) {
        clearLocalSession()
      }
      toast.success('密码已修改，请重新登录')
      void navigate('/login', { replace: true })
    },
  })

  const handleSubmit = form.handleSubmit((values) => {
    passwordMutation.mutate(values)
  })

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-soft/65 px-3.5 py-2.5 text-xs leading-relaxed text-amber-foreground">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber" />
        <span>修改密码后将注销所有端会话，需使用新密码重新登录</span>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="admin-old-password">当前密码</Label>
        <Input
          id="admin-old-password"
          type="password"
          autoComplete="current-password"
          placeholder="请输入当前密码"
          className="h-10 rounded-xl bg-white"
          aria-invalid={Boolean(form.formState.errors.oldPassword)}
          {...form.register('oldPassword')}
        />
        {form.formState.errors.oldPassword && (
          <p className="text-xs text-destructive">
            {form.formState.errors.oldPassword.message}
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="admin-new-password">新密码</Label>
          <Input
            id="admin-new-password"
            type="password"
            autoComplete="new-password"
            placeholder="6~64 位可见字符"
            className="h-10 rounded-xl bg-white"
            aria-invalid={Boolean(form.formState.errors.newPassword)}
            {...form.register('newPassword')}
          />
          {form.formState.errors.newPassword && (
            <p className="text-xs text-destructive">
              {form.formState.errors.newPassword.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="admin-confirm-password">确认新密码</Label>
          <Input
            id="admin-confirm-password"
            type="password"
            autoComplete="new-password"
            placeholder="请再次输入新密码"
            className="h-10 rounded-xl bg-white"
            aria-invalid={Boolean(form.formState.errors.confirmPassword)}
            {...form.register('confirmPassword')}
          />
          {form.formState.errors.confirmPassword && (
            <p className="text-xs text-destructive">
              {form.formState.errors.confirmPassword.message}
            </p>
          )}
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={passwordMutation.isPending}
          className="prism-primary-btn prism-glint h-9.5 rounded-full border-0 px-5 text-sm font-medium"
        >
          {passwordMutation.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <KeyRound className="size-4" />
          )}
          更新密码
        </Button>
      </div>
    </form>
  )
}

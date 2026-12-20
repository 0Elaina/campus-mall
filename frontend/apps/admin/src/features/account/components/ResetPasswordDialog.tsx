import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  CREDENTIAL_RULES,
  captureSessionIdentity,
  isSameSession,
  type Account,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@campus-mall/ui/components/dialog'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { useResetAccountPassword } from '@/features/account/admin-queries'
import { useAuthStore } from '@/lib/runtime'

const resetPasswordSchema = z.object({
  new_password: z
    .string()
    .min(
      CREDENTIAL_RULES.passwordMin,
      `新密码至少 ${CREDENTIAL_RULES.passwordMin} 位`,
    )
    .max(
      CREDENTIAL_RULES.passwordMax,
      `新密码最多 ${CREDENTIAL_RULES.passwordMax} 位`,
    )
    .regex(
      CREDENTIAL_RULES.visibleAsciiRegex,
      '仅允许英文字母、数字及常见可见 ASCII 符号',
    ),
})

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>

interface ResetPasswordDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  account: Account | null
}

export function ResetPasswordDialog({
  open,
  onOpenChange,
  account,
}: ResetPasswordDialogProps) {
  const formSessionRef = useRef(0)
  const [showPassword, setShowPassword] = useState(false)
  const resetPassword = useResetAccountPassword()

  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { new_password: '' },
  })

  const accountId = account?.id ?? null
  const [prevOpenKey, setPrevOpenKey] = useState(`${open}:${accountId ?? ''}`)
  const currentOpenKey = `${open}:${accountId ?? ''}`
  if (prevOpenKey !== currentOpenKey) {
    setPrevOpenKey(currentOpenKey)
    if (open) {
      setShowPassword(false)
    }
  }

  useEffect(() => {
    formSessionRef.current += 1
    if (open) {
      form.reset({ new_password: '' })
    }
  }, [open, accountId, form])

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (!account) {
      return
    }
    const target = account
    const requestSession = formSessionRef.current
    const authSnapshot = captureSessionIdentity(useAuthStore)

    void form.handleSubmit((values) => {
      resetPassword.mutate(
        { id: target.id, new_password: values.new_password },
        {
          onSuccess: () => {
            if (
              formSessionRef.current !== requestSession ||
              !isSameSession(useAuthStore, authSnapshot)
            ) {
              return
            }
            toast.success(`已重置 @${target.username} 的密码并吊销其登录会话`)
            onOpenChange(false)
          },
        },
      )
    })(event)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-panel rounded-[1.75rem] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>重置用户密码</DialogTitle>
          <DialogDescription>
            正在为 @{account?.username}
            {account?.nickname ? `（${account.nickname}）` : ''}
            重置登录密码，提交后将强制下线该账号全部会话。
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="admin-reset-password">新密码</Label>
            <div className="relative">
              <Input
                id="admin-reset-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="6~64 位英文字母、数字或可见符号"
                className="rounded-xl bg-white pr-10"
                {...form.register('new_password')}
              />
              <button
                type="button"
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
            {form.formState.errors.new_password && (
              <p className="text-xs text-destructive">
                {form.formState.errors.new_password.message}
              </p>
            )}
          </div>

          <DialogFooter className="gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-full bg-white"
            >
              取消
            </Button>
            <Button
              type="submit"
              disabled={resetPassword.isPending}
              className="prism-primary-btn rounded-full border-0 px-5"
            >
              {resetPassword.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              确认重置
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

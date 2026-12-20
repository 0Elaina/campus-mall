import { useEffect, useRef, type FormEvent } from 'react'
import {
  WALLET_RULES,
  captureSessionIdentity,
  formatPrice,
  isSameSession,
  newIdempotencyKey,
  parseYuanToCents,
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
import { Loader2 } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { useRechargeWallet } from '@/features/wallet/queries'
import {
  rechargeSchema,
  type RechargeFormValues,
} from '@/features/wallet/schemas'
import { useAuthStore } from '@/lib/runtime'

interface RechargeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function RechargeDialog({ open, onOpenChange }: RechargeDialogProps) {
  const formSessionRef = useRef(0)
  const intentKeyRef = useRef<{ fingerprint: string; key: string } | null>(null)
  const recharge = useRechargeWallet()

  const form = useForm<RechargeFormValues>({
    resolver: zodResolver(rechargeSchema),
    defaultValues: { amount_yuan: '50', remark: '' },
  })

  useEffect(() => {
    formSessionRef.current += 1
    if (open) {
      intentKeyRef.current = null
      form.reset({ amount_yuan: '50', remark: '' })
    }
  }, [open, form])

  const currentAmount = useWatch({ control: form.control, name: 'amount_yuan' })

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    const requestSession = formSessionRef.current
    const authSnapshot = captureSessionIdentity(useAuthStore)

    void form.handleSubmit((values) => {
      const amountCents = parseYuanToCents(values.amount_yuan)
      if (amountCents === null || amountCents <= 0) {
        return
      }
      const trimmedRemark = values.remark.trim()
      const fingerprint = JSON.stringify([amountCents, trimmedRemark])
      if (
        !intentKeyRef.current ||
        intentKeyRef.current.fingerprint !== fingerprint
      ) {
        intentKeyRef.current = { fingerprint, key: newIdempotencyKey() }
      }
      const idempotencyKey = intentKeyRef.current.key

      recharge.mutate(
        {
          amount_cents: amountCents,
          remark: trimmedRemark || undefined,
          idempotencyKey,
        },
        {
          onSuccess: (result) => {
            if (formSessionRef.current === requestSession) {
              intentKeyRef.current = null
            }
            if (
              formSessionRef.current !== requestSession ||
              !isSameSession(useAuthStore, authSnapshot)
            ) {
              return
            }
            toast.success(
              `充值成功，已入账 ${formatPrice(result.transaction.amount_cents)}`,
            )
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
          <DialogTitle>模拟充值</DialogTitle>
          <DialogDescription>
            1 代币 = ¥1.00，单次充值范围 ¥0.01 ~ ¥1000.00，提交后立即入账。
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>常用面额</Label>
            <div className="grid grid-cols-4 gap-2">
              {WALLET_RULES.rechargePresetsYuan.map((preset) => {
                const active = currentAmount?.trim() === preset
                return (
                  <Button
                    key={preset}
                    type="button"
                    variant={active ? 'default' : 'outline'}
                    size="sm"
                    onClick={() =>
                      form.setValue('amount_yuan', preset, {
                        shouldValidate: true,
                      })
                    }
                    className={`font-mono-num rounded-full ${
                      active
                        ? 'prism-primary-btn border-0'
                        : 'bg-white/85 hover:bg-white'
                    }`}
                  >
                    ¥{preset}
                  </Button>
                )
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="recharge-amount">充值金额（元 / 代币）</Label>
            <Input
              id="recharge-amount"
              inputMode="decimal"
              placeholder="例如：50.00"
              className="font-mono-num rounded-xl bg-white/85"
              {...form.register('amount_yuan')}
            />
            {form.formState.errors.amount_yuan && (
              <p className="text-xs text-destructive">
                {form.formState.errors.amount_yuan.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="recharge-remark">备注（可选）</Label>
            <Input
              id="recharge-remark"
              placeholder="留空默认「模拟充值」"
              maxLength={WALLET_RULES.remarkMax}
              className="rounded-xl bg-white/85"
              {...form.register('remark')}
            />
            {form.formState.errors.remark && (
              <p className="text-xs text-destructive">
                {form.formState.errors.remark.message}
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
              disabled={recharge.isPending}
              className="prism-primary-btn prism-glint rounded-full border-0 px-5"
            >
              {recharge.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              确认充值
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

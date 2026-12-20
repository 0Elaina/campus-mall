import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  WALLET_RULES,
  captureSessionIdentity,
  formatPrice,
  idempotentIntentStore,
  isSameSession,
  parseYuanToCents,
  type PendingIdempotentIntent,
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
import { AlertTriangle, Loader2 } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import {
  getRechargeIntentScope,
  useRechargeWallet,
  type RechargeIntentPayload,
} from '@/features/wallet/queries'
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
  const accountId = useAuthStore((state) => state.session?.account.id)
  const scopeKey = getRechargeIntentScope(accountId ?? '')
  const recharge = useRechargeWallet()

  const [pendingIntent, setPendingIntent] =
    useState<PendingIdempotentIntent<RechargeIntentPayload> | null>(null)

  const form = useForm<RechargeFormValues>({
    resolver: zodResolver(rechargeSchema),
    defaultValues: { amount_yuan: '50', remark: '' },
  })

  const [prevOpenKey, setPrevOpenKey] = useState(`${open}:${scopeKey}`)
  const currentOpenKey = `${open}:${scopeKey}`
  if (prevOpenKey !== currentOpenKey) {
    setPrevOpenKey(currentOpenKey)
    if (open && accountId) {
      setPendingIntent(
        idempotentIntentStore.get<RechargeIntentPayload>(scopeKey),
      )
    }
  }

  useEffect(() => {
    formSessionRef.current += 1
    if (!open || !accountId) {
      return
    }
    const existing = idempotentIntentStore.get<RechargeIntentPayload>(scopeKey)
    if (existing) {
      form.reset({
        amount_yuan: existing.payload.amount_yuan,
        remark: existing.payload.remark,
      })
    } else {
      form.reset({ amount_yuan: '50', remark: '' })
    }
  }, [open, accountId, scopeKey, form])

  const currentAmount = useWatch({ control: form.control, name: 'amount_yuan' })
  const hasPending = Boolean(pendingIntent)

  const handleDiscardPending = () => {
    idempotentIntentStore.clear(scopeKey)
    setPendingIntent(null)
    form.reset({ amount_yuan: '50', remark: '' })
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (!accountId) {
      return
    }
    const requestSession = formSessionRef.current
    const authSnapshot = captureSessionIdentity(useAuthStore)
    const activeScopeKey = scopeKey

    void form.handleSubmit((values) => {
      const amountCents = parseYuanToCents(values.amount_yuan)
      if (amountCents === null || amountCents <= 0) {
        return
      }
      const trimmedRemark = values.remark.trim()
      const fingerprint = JSON.stringify([amountCents, trimmedRemark])
      const payloadForStore: RechargeIntentPayload = {
        amount_yuan: values.amount_yuan.trim(),
        remark: trimmedRemark,
      }
      const idempotencyKey = idempotentIntentStore.acquire(
        activeScopeKey,
        fingerprint,
        payloadForStore,
      )

      recharge.mutate(
        {
          amount_cents: amountCents,
          remark: trimmedRemark || undefined,
          idempotencyKey,
          intentScopeKey: activeScopeKey,
        },
        {
          onSuccess: (result) => {
            if (
              formSessionRef.current !== requestSession ||
              !isSameSession(useAuthStore, authSnapshot)
            ) {
              return
            }
            setPendingIntent(null)
            toast.success(
              `充值成功，已入账 ${formatPrice(result.transaction.amount_cents)}`,
            )
            onOpenChange(false)
          },
          onError: () => {
            if (
              formSessionRef.current !== requestSession ||
              !isSameSession(useAuthStore, authSnapshot)
            ) {
              return
            }
            setPendingIntent(
              idempotentIntentStore.get<RechargeIntentPayload>(activeScopeKey),
            )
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

        {pendingIntent && (
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-soft/70 p-3 text-xs text-amber-foreground">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber" />
              <p className="leading-relaxed">
                上一次提交（¥{pendingIntent.payload.amount_yuan}
                ）结果尚未确认。点击「重试原请求」将复用原幂等键防止重复入账；若已核对流水确认无需重试，可放弃新建。
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={recharge.isPending}
              onClick={handleDiscardPending}
              className="h-7 shrink-0 rounded-full px-2 text-xs text-amber-foreground hover:bg-white/70"
            >
              放弃并新建
            </Button>
          </div>
        )}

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
                    disabled={hasPending || recharge.isPending}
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
              disabled={hasPending || recharge.isPending}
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
              disabled={hasPending || recharge.isPending}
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
              {hasPending ? '重试原请求' : '确认充值'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

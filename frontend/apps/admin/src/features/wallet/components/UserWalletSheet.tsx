import {
  useCallback,
  useEffect,
  useRef,
  useSyncExternalStore,
  type FormEvent,
} from 'react'
import {
  WALLET_BIZ_TYPE_LABELS,
  WALLET_RULES,
  captureSessionIdentity,
  formatDateTime,
  formatPrice,
  idempotentIntentStore,
  isSameSession,
  parseYuanToCents,
  type Account,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@campus-mall/ui/components/sheet'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { Textarea } from '@campus-mall/ui/components/textarea'
import {
  WalletAmountText,
  WalletBizTypeBadge,
} from '@campus-mall/ui/components/wallet-tx-badge'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  AlertTriangle,
  ArrowRight,
  Loader2,
  MinusCircle,
  PlusCircle,
  RefreshCw,
  Wallet,
} from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import { toast } from 'sonner'
import {
  getAdjustWalletIntentScope,
  useAdjustAdminWallet,
  useAdminWallet,
  useAdminWalletTransactions,
  useIsAdjustingAdminWallet,
  type AdjustWalletIntentPayload,
} from '@/features/wallet/queries'
import {
  adjustWalletSchema,
  type AdjustWalletFormValues,
} from '@/features/wallet/schemas'
import { useAuthStore } from '@/lib/runtime'

interface UserWalletSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  account: Account | null
}

export function UserWalletSheet({
  open,
  onOpenChange,
  account,
}: UserWalletSheetProps) {
  const formSessionRef = useRef(0)
  const adminId = useAuthStore((state) => state.session?.account.id)
  const accountId = open && account ? account.id : null
  const scopeKey = getAdjustWalletIntentScope(adminId ?? '', accountId ?? '')

  const walletQuery = useAdminWallet(accountId)
  const recentTxQuery = useAdminWalletTransactions(
    {
      account_id: accountId ?? undefined,
      page: 1,
      page_size: WALLET_RULES.recentDrawerSize,
    },
    { enabled: Boolean(accountId), keepPreviousData: false },
  )
  const adjustWallet = useAdjustAdminWallet(accountId)
  const isAdjustingGlobal = useIsAdjustingAdminWallet(accountId)
  const isSubmitting = adjustWallet.isPending || isAdjustingGlobal

  const subscribe = useCallback(
    (listener: () => void) => idempotentIntentStore.subscribe(scopeKey, listener),
    [scopeKey],
  )
  const getSnapshot = useCallback(
    () => idempotentIntentStore.get<AdjustWalletIntentPayload>(scopeKey),
    [scopeKey],
  )
  const pendingIntent = useSyncExternalStore(subscribe, getSnapshot, () => null)

  const form = useForm<AdjustWalletFormValues>({
    resolver: zodResolver(adjustWalletSchema),
    defaultValues: { direction: 'IN', amount_yuan: '', remark: '' },
  })

  const pendingKey = pendingIntent?.key ?? null

  useEffect(() => {
    formSessionRef.current += 1
  }, [open, scopeKey])

  useEffect(() => {
    if (!open || !scopeKey) {
      return
    }
    const existing =
      idempotentIntentStore.get<AdjustWalletIntentPayload>(scopeKey)
    if (existing) {
      form.reset({
        direction: existing.payload.direction,
        amount_yuan: existing.payload.amount_yuan,
        remark: existing.payload.remark,
      })
    } else {
      form.reset({ direction: 'IN', amount_yuan: '', remark: '' })
    }
  }, [open, scopeKey, pendingKey, form])

  const direction = useWatch({ control: form.control, name: 'direction' })
  const hasPending = Boolean(pendingIntent)
  const recentItems = recentTxQuery.data?.items ?? []

  const handleDiscardPending = () => {
    if (!pendingIntent || isSubmitting) {
      return
    }
    idempotentIntentStore.clear(scopeKey, pendingIntent.key)
  }

  const submitWithIntent = (
    targetAccountId: string,
    activeScopeKey: string,
    idempotencyKey: string,
    payload: AdjustWalletIntentPayload,
    isRetry: boolean,
  ) => {
    const absCents = parseYuanToCents(payload.amount_yuan)
    if (absCents === null || absCents <= 0) {
      return
    }
    const deltaCents = payload.direction === 'IN' ? absCents : -absCents
    const requestSession = formSessionRef.current
    const authSnapshot = captureSessionIdentity(useAuthStore)

    adjustWallet.mutate(
      {
        accountId: targetAccountId,
        delta_cents: deltaCents,
        remark: payload.remark.trim(),
        idempotencyKey,
        intentScopeKey: activeScopeKey,
        isRetry,
      },
      {
        onSuccess: (result) => {
          if (
            formSessionRef.current !== requestSession ||
            !isSameSession(useAuthStore, authSnapshot)
          ) {
            return
          }
          form.reset({ direction: 'IN', amount_yuan: '', remark: '' })
          toast.success(
            `调账成功，当前余额 ${formatPrice(result.wallet.balance_cents)}`,
          )
        },
      },
    )
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (!account || !adminId || !scopeKey || isSubmitting) {
      event.preventDefault()
      return
    }
    const targetAccountId = account.id
    const activeScopeKey = scopeKey

    if (hasPending) {
      event.preventDefault()
      const liveIntent =
        idempotentIntentStore.get<AdjustWalletIntentPayload>(activeScopeKey)
      if (!liveIntent) {
        return
      }
      submitWithIntent(
        targetAccountId,
        activeScopeKey,
        liveIntent.key,
        liveIntent.payload,
        true,
      )
      return
    }

    void form.handleSubmit((values) => {
      const existing =
        idempotentIntentStore.get<AdjustWalletIntentPayload>(activeScopeKey)
      if (existing) {
        submitWithIntent(
          targetAccountId,
          activeScopeKey,
          existing.key,
          existing.payload,
          true,
        )
        return
      }
      const absCents = parseYuanToCents(values.amount_yuan)
      if (absCents === null || absCents <= 0) {
        return
      }
      const deltaCents = values.direction === 'IN' ? absCents : -absCents
      const remark = values.remark.trim()
      const fingerprint = JSON.stringify([targetAccountId, deltaCents, remark])
      const payloadForStore: AdjustWalletIntentPayload = {
        direction: values.direction,
        amount_yuan: values.amount_yuan.trim(),
        remark,
      }
      const intent = idempotentIntentStore.acquire(
        activeScopeKey,
        fingerprint,
        payloadForStore,
      )
      submitWithIntent(
        targetAccountId,
        activeScopeKey,
        intent.key,
        intent.payload,
        false,
      )
    })(event)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="glass-panel flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <SheetHeader className="shrink-0 border-b border-border/70 px-6 py-5 pr-12">
          <SheetTitle className="flex items-center gap-2">
            <Wallet className="size-4.5 text-primary" />
            钱包与人工调账
          </SheetTitle>
          <SheetDescription>
            @{account?.username}
            {account?.nickname ? `（${account.nickname}）` : ''}
            {account ? ` · ID ${account.id}` : ''}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* 余额卡片 */}
          <section className="solid-panel space-y-1.5 rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-muted-foreground">
              当前代币余额（1 代币 = ¥1.00）
            </p>
            {walletQuery.data ? (
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-mono-num text-3xl font-bold text-foreground">
                  {formatPrice(walletQuery.data.balance_cents)}
                </p>
                {walletQuery.data.updated_at && (
                  <span className="font-mono-num text-[11px] text-muted-foreground">
                    {formatDateTime(walletQuery.data.updated_at)}
                  </span>
                )}
              </div>
            ) : walletQuery.isError ? (
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>余额加载失败</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void walletQuery.refetch()}
                  className="h-7 rounded-full bg-white px-2.5 text-xs"
                >
                  <RefreshCw className="size-3" />
                  重试
                </Button>
              </div>
            ) : walletQuery.fetchStatus === 'paused' ? (
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>暂未获取余额（网络已暂停）</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void walletQuery.refetch()}
                  className="h-7 rounded-full bg-white px-2.5 text-xs"
                >
                  <RefreshCw className="size-3" />
                  重试
                </Button>
              </div>
            ) : (
              <Skeleton className="h-9 w-36 rounded-lg" />
            )}
          </section>

          {/* 人工调账表单 */}
          <form
            onSubmit={handleSubmit}
            className="solid-panel space-y-4 rounded-2xl p-4 sm:p-5"
          >
            <h3 className="text-sm font-semibold text-foreground">人工调账</h3>

            {pendingIntent && (
              <div className="flex items-start justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-soft/70 p-3 text-xs text-amber-foreground">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber" />
                  <p className="leading-relaxed">
                    上次调账（
                    {pendingIntent.payload.direction === 'IN' ? '+' : '-'}¥
                    {pendingIntent.payload.amount_yuan}
                    ）结果未确认，点击「重试原请求」将复用原幂等键防重复入账或扣款。
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={handleDiscardPending}
                  className="h-7 shrink-0 rounded-full px-2 text-xs text-amber-foreground hover:bg-white/70"
                >
                  放弃
                </Button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                disabled={hasPending || isSubmitting}
                variant={direction === 'IN' ? 'default' : 'outline'}
                size="sm"
                onClick={() => form.setValue('direction', 'IN')}
                className={`rounded-full ${
                  direction === 'IN'
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-white'
                }`}
              >
                <PlusCircle className="size-4" />
                增加余额
              </Button>
              <Button
                type="button"
                disabled={hasPending || isSubmitting}
                variant={direction === 'OUT' ? 'default' : 'outline'}
                size="sm"
                onClick={() => form.setValue('direction', 'OUT')}
                className={`rounded-full ${
                  direction === 'OUT'
                    ? 'bg-destructive text-white hover:bg-destructive/90'
                    : 'bg-white'
                }`}
              >
                <MinusCircle className="size-4" />
                扣减余额
              </Button>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adjust-wallet-amount">调账金额（元 / 代币）</Label>
              <Input
                id="adjust-wallet-amount"
                inputMode="decimal"
                disabled={hasPending || isSubmitting}
                placeholder="请输入正数金额，最多两位小数"
                className="font-mono-num rounded-xl bg-white"
                {...form.register('amount_yuan')}
              />
              {form.formState.errors.amount_yuan && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.amount_yuan.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adjust-wallet-remark">调账原因</Label>
              <Textarea
                id="adjust-wallet-remark"
                rows={2}
                disabled={hasPending || isSubmitting}
                maxLength={WALLET_RULES.remarkMax}
                placeholder="请填写明确原因，将永久记录在账务流水中"
                className="rounded-xl bg-white"
                {...form.register('remark')}
              />
              {form.formState.errors.remark && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.remark.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting || !account}
              className={`w-full rounded-full border-0 ${
                direction === 'OUT'
                  ? 'bg-destructive text-white hover:bg-destructive/90'
                  : 'prism-primary-btn'
              }`}
            >
              {isSubmitting && (
                <Loader2 className="size-4 animate-spin" />
              )}
              {hasPending
                ? '重试原请求'
                : direction === 'OUT'
                  ? '确认扣减'
                  : '确认增加'}
            </Button>
          </form>

          {/* 最近流水 */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">最近流水</h3>
              {account && (
                <Link
                  to={`/wallet-transactions?account_id=${encodeURIComponent(account.id)}`}
                  onClick={() => onOpenChange(false)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  查看全部
                  <ArrowRight className="size-3" />
                </Link>
              )}
            </div>

            {recentTxQuery.isLoading || recentTxQuery.isPlaceholderData ? (
              <div className="space-y-2">
                {Array.from({ length: 2 }).map((_, index) => (
                  <Skeleton key={index} className="h-14 w-full rounded-xl" />
                ))}
              </div>
            ) : recentTxQuery.isError ? (
              <p className="rounded-xl border border-border/80 bg-muted/35 p-3 text-xs text-muted-foreground">
                流水加载失败，请稍后重试
              </p>
            ) : recentItems.length === 0 ? (
              <p className="rounded-xl border border-border/80 bg-muted/35 p-3 text-xs text-muted-foreground">
                暂无账务流水
              </p>
            ) : (
              <div className="space-y-2">
                {recentItems.map((tx) => (
                  <div
                    key={tx.id}
                    className="solid-panel flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <WalletBizTypeBadge bizType={tx.biz_type} />
                        <span className="truncate text-xs text-foreground">
                          {tx.remark || WALLET_BIZ_TYPE_LABELS[tx.biz_type]}
                        </span>
                      </div>
                      <p className="font-mono-num text-[11px] text-muted-foreground">
                        {formatDateTime(tx.created_at)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <WalletAmountText
                        direction={tx.direction}
                        amountCents={tx.amount_cents}
                        className="text-sm"
                      />
                      <p className="font-mono-num text-[10px] text-muted-foreground">
                        余 {formatPrice(tx.balance_after_cents)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  )
}

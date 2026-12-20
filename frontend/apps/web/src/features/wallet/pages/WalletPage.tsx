import { useEffect, useState } from 'react'
import {
  WALLET_BIZ_TYPE_LABELS,
  WALLET_DIRECTION_LABELS,
  WALLET_RULES,
  formatDateTime,
  formatPrice,
  type WalletBizType,
  type WalletDirection,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { PaginationBar } from '@campus-mall/ui/components/pagination-bar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@campus-mall/ui/components/select'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import {
  WalletAmountText,
  WalletBizTypeBadge,
} from '@campus-mall/ui/components/wallet-tx-badge'
import { PRISM_EASE } from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import { Plus, ReceiptText, RefreshCw, Wallet } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { RechargeDialog } from '@/features/wallet/components/RechargeDialog'
import {
  useMyWallet,
  useMyWalletTransactions,
} from '@/features/wallet/queries'

const ALL_VALUE = '__ALL__'

function parsePage(raw: string | null): number {
  const num = Number(raw)
  return Number.isInteger(num) && num >= 1 ? num : 1
}

export function WalletPage() {
  const [rechargeOpen, setRechargeOpen] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const [bizType, setBizType] = useState<WalletBizType | ''>('')
  const [direction, setDirection] = useState<WalletDirection | ''>('')
  const page = parsePage(searchParams.get('page'))

  const setPage = (nextPage: number, replace = false) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (nextPage <= 1) {
          next.delete('page')
        } else {
          next.set('page', String(nextPage))
        }
        return next
      },
      { replace },
    )
  }

  const walletQuery = useMyWallet()
  const txQuery = useMyWalletTransactions({
    page,
    page_size: WALLET_RULES.pageSize,
    biz_type: bizType || undefined,
    direction: direction || undefined,
  })

  const items = txQuery.data?.items ?? []
  const total = txQuery.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / WALLET_RULES.pageSize))
  const hasFilters = Boolean(bizType || direction)

  useEffect(() => {
    if (
      txQuery.isLoading ||
      txQuery.isPlaceholderData ||
      txQuery.isError ||
      total <= 0 ||
      page <= totalPages
    ) {
      return
    }
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (totalPages <= 1) {
          next.delete('page')
        } else {
          next.set('page', String(totalPages))
        }
        return next
      },
      { replace: true },
    )
  }, [
    txQuery.isLoading,
    txQuery.isPlaceholderData,
    txQuery.isError,
    total,
    page,
    totalPages,
    setSearchParams,
  ])

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: PRISM_EASE.enter }}
      className="mx-auto max-w-4xl space-y-5"
    >
      {/* 余额概览卡 */}
      <section className="glass-card prism-edge relative overflow-hidden rounded-[2rem] p-6 sm:p-7">
        <div
          className="pointer-events-none absolute -top-12 -right-12 h-48 w-48 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(59,130,246,0.22) 0%, transparent 72%)',
          }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Wallet className="size-4 text-primary" />
              <span>模拟代币余额（1 代币 = ¥1.00）</span>
            </div>
            {walletQuery.data ? (
              <div className="space-y-1">
                <p className="font-mono-num text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  {formatPrice(walletQuery.data.balance_cents)}
                </p>
                {walletQuery.data.updated_at && (
                  <p className="font-mono-num text-[11px] text-muted-foreground">
                    更新于 {formatDateTime(walletQuery.data.updated_at)}
                  </p>
                )}
              </div>
            ) : walletQuery.isError ? (
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <span>余额加载失败</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void walletQuery.refetch()}
                  className="h-8 rounded-full bg-white px-3 text-xs"
                >
                  <RefreshCw className="size-3.5" />
                  重试
                </Button>
              </div>
            ) : walletQuery.fetchStatus === 'paused' ? (
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <span>暂未获取余额（网络已暂停）</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void walletQuery.refetch()}
                  className="h-8 rounded-full bg-white px-3 text-xs"
                >
                  <RefreshCw className="size-3.5" />
                  重试
                </Button>
              </div>
            ) : (
              <Skeleton className="h-10 w-44 rounded-xl" />
            )}
          </div>

          <Button
            type="button"
            onClick={() => setRechargeOpen(true)}
            className="prism-primary-btn prism-glint h-10 shrink-0 rounded-full border-0 px-6 text-sm font-medium"
          >
            <Plus className="size-4" />
            模拟充值
          </Button>
        </div>
      </section>

      {/* 流水筛选工具栏 */}
      <section className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <ReceiptText className="size-4 text-primary" />
          <span>账务流水</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={bizType || ALL_VALUE}
            onValueChange={(value) => {
              setBizType(
                value === ALL_VALUE ? '' : (value as WalletBizType),
              )
              setPage(1)
            }}
          >
            <SelectTrigger
              aria-label="业务类型"
              className="h-9 w-36 rounded-full border-input/80 bg-white/85 text-xs sm:text-sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="glass-panel rounded-2xl">
              <SelectItem value={ALL_VALUE} className="rounded-xl">
                全部类型
              </SelectItem>
              {(
                Object.entries(WALLET_BIZ_TYPE_LABELS) as [
                  WalletBizType,
                  string,
                ][]
              ).map(([value, label]) => (
                <SelectItem key={value} value={value} className="rounded-xl">
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={direction || ALL_VALUE}
            onValueChange={(value) => {
              setDirection(
                value === ALL_VALUE ? '' : (value as WalletDirection),
              )
              setPage(1)
            }}
          >
            <SelectTrigger
              aria-label="资金方向"
              className="h-9 w-28 rounded-full border-input/80 bg-white/85 text-xs sm:text-sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="glass-panel rounded-2xl">
              <SelectItem value={ALL_VALUE} className="rounded-xl">
                全部方向
              </SelectItem>
              {(
                Object.entries(WALLET_DIRECTION_LABELS) as [
                  WalletDirection,
                  string,
                ][]
              ).map(([value, label]) => (
                <SelectItem key={value} value={value} className="rounded-xl">
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setBizType('')
                setDirection('')
                setPage(1)
              }}
              className="h-9 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
            >
              重置
            </Button>
          )}
        </div>
      </section>

      {/* 流水列表 */}
      {txQuery.isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-2xl" />
          ))}
        </div>
      ) : txQuery.isError ? (
        <section className="glass-card flex flex-col items-center gap-3 rounded-[2rem] px-6 py-14 text-center">
          <ReceiptText className="size-10 text-muted-foreground/60" />
          <p className="text-sm font-medium text-foreground">账务流水加载失败</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void txQuery.refetch()}
            className="rounded-full bg-white px-4"
          >
            <RefreshCw className="size-3.5" />
            重试
          </Button>
        </section>
      ) : items.length === 0 ? (
        <>
          <section className="glass-card flex flex-col items-center gap-3 rounded-[2rem] px-6 py-14 text-center">
            <ReceiptText className="size-10 text-muted-foreground/55" />
            <p className="text-sm font-medium text-foreground">
              {total > 0
                ? '当前页已无流水，正在返回有效页'
                : hasFilters
                  ? '没有匹配的账务流水'
                  : '暂无账务流水'}
            </p>
          </section>

          {total > 0 && (
            <PaginationBar
              page={page}
              pageSize={WALLET_RULES.pageSize}
              total={total}
              disabled={txQuery.isPlaceholderData}
              onPageChange={setPage}
              className="pt-1"
            />
          )}
        </>
      ) : (
        <>
          <section
            className={`space-y-2.5 transition-opacity ${
              txQuery.isFetching ? 'opacity-70' : 'opacity-100'
            }`}
          >
            {items.map((tx) => (
              <article
                key={tx.id}
                className="glass-card flex flex-col justify-between gap-3 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <WalletBizTypeBadge bizType={tx.biz_type} />
                    <span className="truncate text-sm font-medium text-foreground">
                      {tx.remark || WALLET_BIZ_TYPE_LABELS[tx.biz_type]}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[11px] text-muted-foreground">
                    <span className="font-mono-num">
                      {formatDateTime(tx.created_at)}
                    </span>
                    <span className="font-mono-num break-all">
                      流水号 {tx.tx_no}
                    </span>
                    {tx.biz_no && (
                      <span className="font-mono-num break-all">
                        业务单号 {tx.biz_no}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-baseline justify-between gap-4 border-t border-border/60 pt-2.5 sm:flex-col sm:items-end sm:gap-0.5 sm:border-t-0 sm:pt-0">
                  <WalletAmountText
                    direction={tx.direction}
                    amountCents={tx.amount_cents}
                    className="text-base sm:text-lg"
                  />
                  <span className="font-mono-num text-[11px] text-muted-foreground">
                    余额 {formatPrice(tx.balance_after_cents)}
                  </span>
                </div>
              </article>
            ))}
          </section>

          <PaginationBar
            page={page}
            pageSize={WALLET_RULES.pageSize}
            total={total}
            disabled={txQuery.isPlaceholderData}
            onPageChange={setPage}
            className="pt-1"
          />
        </>
      )}

      <RechargeDialog open={rechargeOpen} onOpenChange={setRechargeOpen} />
    </motion.div>
  )
}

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
import { Input } from '@campus-mall/ui/components/input'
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@campus-mall/ui/components/table'
import {
  WalletAmountText,
  WalletBizTypeBadge,
} from '@campus-mall/ui/components/wallet-tx-badge'
import { ReceiptText, RefreshCw, Search } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { useAdminWalletTransactions } from '@/features/wallet/queries'

const ALL_VALUE = '__ALL__'

function parsePage(raw: string | null): number {
  const num = Number(raw)
  return Number.isInteger(num) && num >= 1 ? num : 1
}

function parseBizType(raw: string | null): WalletBizType | '' {
  if (
    raw === 'RECHARGE' ||
    raw === 'ORDER_PAY' ||
    raw === 'ORDER_REFUND' ||
    raw === 'MANUAL_ADJUST'
  ) {
    return raw
  }
  return ''
}

function parseDirection(raw: string | null): WalletDirection | '' {
  if (raw === 'IN' || raw === 'OUT') {
    return raw
  }
  return ''
}

export function WalletTransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams()

  const page = parsePage(searchParams.get('page'))
  const accountIdParam = searchParams.get('account_id') ?? ''
  const bizType = parseBizType(searchParams.get('biz_type'))
  const direction = parseDirection(searchParams.get('direction'))
  const txNoParam = searchParams.get('tx_no') ?? ''
  const bizNoParam = searchParams.get('biz_no') ?? ''

  const [prevSearchKey, setPrevSearchKey] = useState(
    `${accountIdParam}|${txNoParam}|${bizNoParam}`,
  )
  const [accountIdInput, setAccountIdInput] = useState(accountIdParam)
  const [txNoInput, setTxNoInput] = useState(txNoParam)
  const [bizNoInput, setBizNoInput] = useState(bizNoParam)

  const currentSearchKey = `${accountIdParam}|${txNoParam}|${bizNoParam}`
  if (prevSearchKey !== currentSearchKey) {
    setPrevSearchKey(currentSearchKey)
    setAccountIdInput(accountIdParam)
    setTxNoInput(txNoParam)
    setBizNoInput(bizNoParam)
  }

  const updateParams = (patch: Record<string, string | null>) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(patch)) {
        if (value) {
          next.set(key, value)
        } else {
          next.delete(key)
        }
      }
      return next
    })
  }

  const applyExactFilters = () => {
    updateParams({
      account_id: accountIdInput.trim() || null,
      tx_no: txNoInput.trim() || null,
      biz_no: bizNoInput.trim() || null,
      page: null,
    })
  }

  const txQuery = useAdminWalletTransactions(
    {
      page,
      page_size: WALLET_RULES.pageSize,
      account_id: accountIdParam || undefined,
      biz_type: bizType || undefined,
      direction: direction || undefined,
      tx_no: txNoParam || undefined,
      biz_no: bizNoParam || undefined,
    },
    { keepPreviousData: true },
  )

  const items = txQuery.data?.items ?? []
  const total = txQuery.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / WALLET_RULES.pageSize))
  const hasFilters = Boolean(
    accountIdParam || bizType || direction || txNoParam || bizNoParam,
  )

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
    <div className="space-y-4">
      <section className="solid-panel space-y-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ReceiptText className="size-4.5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              全平台账务流水
            </h2>
            <p className="text-xs text-muted-foreground">
              不可变资金流水审计，支持按账号 ID、流水号、业务单号精确筛选
            </p>
          </div>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            applyExactFilters()
          }}
          className="flex flex-wrap items-center gap-2.5"
        >
          <Input
            value={accountIdInput}
            onChange={(event) => setAccountIdInput(event.target.value)}
            placeholder="账号 ID"
            aria-label="筛选账号 ID"
            className="font-mono-num h-9 w-28 rounded-full bg-white text-sm"
          />
          <Input
            value={txNoInput}
            onChange={(event) => setTxNoInput(event.target.value)}
            placeholder="精确流水号"
            aria-label="筛选流水号"
            className="font-mono-num h-9 w-52 rounded-full bg-white text-sm"
          />
          <Input
            value={bizNoInput}
            onChange={(event) => setBizNoInput(event.target.value)}
            placeholder="精确业务单号"
            aria-label="筛选业务单号"
            className="font-mono-num h-9 w-48 rounded-full bg-white text-sm"
          />

          <Select
            value={bizType || ALL_VALUE}
            onValueChange={(value) =>
              updateParams({
                biz_type: value === ALL_VALUE ? null : value,
                page: null,
              })
            }
          >
            <SelectTrigger
              aria-label="业务类型"
              className="h-9 w-32 rounded-full bg-white text-sm"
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
            onValueChange={(value) =>
              updateParams({
                direction: value === ALL_VALUE ? null : value,
                page: null,
              })
            }
          >
            <SelectTrigger
              aria-label="资金方向"
              className="h-9 w-28 rounded-full bg-white text-sm"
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

          <Button
            type="submit"
            size="sm"
            className="prism-primary-btn h-9 rounded-full border-0 px-4 text-xs font-medium"
          >
            <Search className="size-3.5" />
            查询
          </Button>

          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setAccountIdInput('')
                setTxNoInput('')
                setBizNoInput('')
                setSearchParams({})
              }}
              className="h-9 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
            >
              重置
            </Button>
          )}
        </form>
      </section>

      <section className="solid-panel overflow-hidden rounded-2xl">
        {txQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full rounded-xl" />
            ))}
          </div>
        ) : txQuery.isError ? (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <p className="text-sm font-medium text-foreground">
              账务流水加载失败
            </p>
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
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <ReceiptText className="size-9 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              {hasFilters ? '没有匹配的账务流水' : '暂无账务流水'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-4 py-3 text-xs">时间</TableHead>
                  <TableHead className="px-4 py-3 text-xs">账号 ID</TableHead>
                  <TableHead className="px-4 py-3 text-xs">类型</TableHead>
                  <TableHead className="px-4 py-3 text-xs text-right">
                    金额
                  </TableHead>
                  <TableHead className="px-4 py-3 text-xs text-right">
                    变动后余额
                  </TableHead>
                  <TableHead className="px-4 py-3 text-xs">备注</TableHead>
                  <TableHead className="px-4 py-3 text-xs">
                    流水号 / 业务单号
                  </TableHead>
                  <TableHead className="px-4 py-3 text-xs">操作人 ID</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody
                className={
                  txQuery.isFetching ? 'opacity-70 transition-opacity' : ''
                }
              >
                {items.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="font-mono-num whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {formatDateTime(tx.created_at)}
                    </TableCell>
                    <TableCell className="font-mono-num whitespace-nowrap px-4 py-3 text-xs">
                      <button
                        type="button"
                        disabled={txQuery.isPlaceholderData}
                        onClick={() =>
                          updateParams({ account_id: tx.account_id, page: null })
                        }
                        className="font-medium text-primary hover:underline disabled:opacity-50"
                      >
                        {tx.account_id}
                      </button>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <WalletBizTypeBadge bizType={tx.biz_type} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-4 py-3 text-right">
                      <WalletAmountText
                        direction={tx.direction}
                        amountCents={tx.amount_cents}
                        className="text-sm"
                      />
                    </TableCell>
                    <TableCell className="font-mono-num whitespace-nowrap px-4 py-3 text-right text-xs text-muted-foreground">
                      {formatPrice(tx.balance_after_cents)}
                    </TableCell>
                    <TableCell className="max-w-52 truncate px-4 py-3 text-xs text-foreground">
                      {tx.remark || '—'}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <p className="font-mono-num text-[11px] text-foreground">
                        {tx.tx_no}
                      </p>
                      {tx.biz_no && (
                        <p className="font-mono-num text-[11px] text-muted-foreground">
                          单号 {tx.biz_no}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="font-mono-num whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {tx.operator_id}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <PaginationBar
        page={page}
        pageSize={WALLET_RULES.pageSize}
        total={total}
        disabled={txQuery.isPlaceholderData}
        onPageChange={(nextPage) =>
          updateParams({ page: nextPage <= 1 ? null : String(nextPage) })
        }
      />
    </div>
  )
}

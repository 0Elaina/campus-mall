import { useEffect, useMemo, useState } from 'react'
import {
  ACCOUNT_ADMIN_RULES,
  captureSessionIdentity,
  isSameSession,
  type Account,
  type AccountStatus,
} from '@campus-mall/shared'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@campus-mall/ui/components/alert-dialog'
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
import { useTable, type RowSelectionState } from '@tanstack/react-table'
import { RefreshCw, Search, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import {
  useAdminAccounts,
  useBatchUpdateAccountStatus,
} from '@/features/account/admin-queries'
import { ResetPasswordDialog } from '@/features/account/components/ResetPasswordDialog'
import {
  buildUserColumns,
  userTableFeatures,
} from '@/features/account/components/UsersTableColumns'
import { UserWalletSheet } from '@/features/wallet/components/UserWalletSheet'
import { useAuthStore } from '@/lib/runtime'

const ALL_STATUS = '__ALL__'

export function UsersPage() {
  const [page, setPage] = useState(1)
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState<AccountStatus | ''>('')
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})

  const [walletTarget, setWalletTarget] = useState<Account | null>(null)
  const [resetTarget, setResetTarget] = useState<Account | null>(null)
  const [disableConfirmIds, setDisableConfirmIds] = useState<string[] | null>(
    null,
  )

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = keywordInput.trim()
      if (trimmed !== keyword) {
        setKeyword(trimmed)
        setPage(1)
        setRowSelection({})
      }
    }, 300)
    return () => window.clearTimeout(timer)
  }, [keywordInput, keyword])

  const accountsQuery = useAdminAccounts({
    page,
    page_size: ACCOUNT_ADMIN_RULES.pageSize,
    keyword: keyword || undefined,
    status: status || undefined,
  })
  const statusMutation = useBatchUpdateAccountStatus()

  const items = useMemo(
    () => accountsQuery.data?.items ?? [],
    [accountsQuery.data?.items],
  )
  const total = accountsQuery.data?.total ?? 0
  const selectionDisabled =
    accountsQuery.isPlaceholderData || statusMutation.isPending

  const selectedIds = useMemo(() => {
    if (accountsQuery.isPlaceholderData) {
      return []
    }
    return items.filter((item) => rowSelection[item.id]).map((item) => item.id)
  }, [accountsQuery.isPlaceholderData, items, rowSelection])

  const runStatusUpdate = (ids: string[], target: AccountStatus) => {
    if (ids.length === 0) {
      return
    }
    if (ids.length > ACCOUNT_ADMIN_RULES.batchStatusMax) {
      toast.error(`单次最多批量操作 ${ACCOUNT_ADMIN_RULES.batchStatusMax} 个账号`)
      return
    }
    const started = captureSessionIdentity(useAuthStore)
    statusMutation.mutate(
      { ids, status: target },
      {
        onSuccess: (result) => {
          if (!isSameSession(useAuthStore, started)) {
            return
          }
          setRowSelection({})
          setDisableConfirmIds(null)
          toast.success(
            target === 'ACTIVE'
              ? `已启用 ${result.updated_count} 个账号`
              : `已禁用 ${result.updated_count} 个账号并吊销其登录会话`,
          )
        },
      },
    )
  }

  const columns = useMemo(
    () =>
      buildUserColumns({
        busyStatus: statusMutation.isPending,
        selectionDisabled,
        onOpenWallet: (acc) => setWalletTarget(acc),
        onResetPassword: (acc) => setResetTarget(acc),
        onToggleStatus: (acc, target) => {
          if (target === 'DISABLED') {
            setDisableConfirmIds([acc.id])
          } else {
            runStatusUpdate([acc.id], 'ACTIVE')
          }
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [statusMutation.isPending, selectionDisabled],
  )

  const table = useTable({
    features: userTableFeatures,
    data: items,
    columns,
    getRowId: (row) => row.id,
    state: {
      rowSelection: accountsQuery.isPlaceholderData ? {} : rowSelection,
    },
    onRowSelectionChange: setRowSelection,
  })

  const hasFilters = Boolean(keyword || status)

  return (
    <div className="space-y-4">
      <section className="solid-panel space-y-3 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Users className="size-4.5" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                C 端用户列表
              </h2>
              <p className="text-xs text-muted-foreground">
                支持启停管控、密码重置，以及按需查看余额与人工调账
              </p>
            </div>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-num text-xs text-muted-foreground">
                已选 {selectedIds.length} 人
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={statusMutation.isPending}
                onClick={() => runStatusUpdate(selectedIds, 'ACTIVE')}
                className="h-8 rounded-full bg-white px-3 text-xs text-emerald-700 hover:bg-emerald-500/10"
              >
                批量启用
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={statusMutation.isPending}
                onClick={() => setDisableConfirmIds(selectedIds)}
                className="h-8 rounded-full border-destructive/30 bg-white px-3 text-xs text-destructive hover:bg-destructive/10"
              >
                批量禁用
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-56 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={keywordInput}
              onChange={(event) => setKeywordInput(event.target.value)}
              placeholder="搜索用户名或昵称"
              aria-label="搜索用户"
              className="h-9 rounded-full bg-white pl-9 pr-8 text-sm"
            />
            {keywordInput && (
              <button
                type="button"
                aria-label="清空搜索"
                onClick={() => setKeywordInput('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <Select
            value={status || ALL_STATUS}
            onValueChange={(value) => {
              setStatus(value === ALL_STATUS ? '' : (value as AccountStatus))
              setPage(1)
              setRowSelection({})
            }}
          >
            <SelectTrigger
              aria-label="账号状态"
              className="h-9 w-32 rounded-full bg-white text-sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="glass-panel rounded-2xl">
              <SelectItem value={ALL_STATUS} className="rounded-xl">
                全部状态
              </SelectItem>
              <SelectItem value="ACTIVE" className="rounded-xl">
                启用
              </SelectItem>
              <SelectItem value="DISABLED" className="rounded-xl">
                已禁用
              </SelectItem>
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setKeywordInput('')
                setKeyword('')
                setStatus('')
                setPage(1)
                setRowSelection({})
              }}
              className="h-9 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
            >
              重置
            </Button>
          )}
        </div>
      </section>

      <section className="solid-panel overflow-hidden rounded-2xl">
        {accountsQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full rounded-xl" />
            ))}
          </div>
        ) : accountsQuery.isError ? (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <p className="text-sm font-medium text-foreground">
              用户列表加载失败
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void accountsQuery.refetch()}
              className="rounded-full bg-white px-4"
            >
              <RefreshCw className="size-3.5" />
              重试
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <Users className="size-9 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              {hasFilters ? '没有匹配的 C 端用户' : '暂无 C 端用户'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead key={header.id} className="px-4 py-3 text-xs">
                        {header.isPlaceholder ? null : (
                          <table.FlexRender header={header} />
                        )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody
                className={
                  accountsQuery.isFetching ? 'opacity-70 transition-opacity' : ''
                }
              >
                {table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id}>
                    {row.getAllCells().map((cell) => (
                      <TableCell key={cell.id} className="px-4 py-3">
                        <table.FlexRender cell={cell} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <PaginationBar
        page={page}
        pageSize={ACCOUNT_ADMIN_RULES.pageSize}
        total={total}
        disabled={accountsQuery.isPlaceholderData}
        onPageChange={(nextPage) => {
          setPage(nextPage)
          setRowSelection({})
        }}
      />

      <UserWalletSheet
        open={Boolean(walletTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setWalletTarget(null)
          }
        }}
        account={walletTarget}
      />

      <ResetPasswordDialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setResetTarget(null)
          }
        }}
        account={resetTarget}
      />

      <AlertDialog
        open={Boolean(disableConfirmIds)}
        onOpenChange={(open) => {
          if (!open) {
            setDisableConfirmIds(null)
          }
        }}
      >
        <AlertDialogContent className="glass-panel rounded-[1.75rem]">
          <AlertDialogHeader>
            <AlertDialogTitle>禁用 C 端账号</AlertDialogTitle>
            <AlertDialogDescription>
              将禁用选中的 {disableConfirmIds?.length ?? 0}{' '}
              个账号，并立即吊销其全部有效登录会话，禁用后无法继续登录或下单。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">取消</AlertDialogCancel>
            <AlertDialogAction
              disabled={statusMutation.isPending}
              onClick={(event) => {
                event.preventDefault()
                if (disableConfirmIds) {
                  runStatusUpdate(disableConfirmIds, 'DISABLED')
                }
              }}
              className="rounded-full bg-destructive text-white hover:bg-destructive/90"
            >
              {statusMutation.isPending ? '处理中...' : '确认禁用'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

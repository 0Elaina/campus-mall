import {
  AUTH_METHOD_LABELS,
  formatDateTime,
  getAccountInitials,
  resolveMediaUrl,
  type Account,
  type AccountStatus,
} from '@campus-mall/shared'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@campus-mall/ui/components/avatar'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import { Checkbox } from '@campus-mall/ui/components/checkbox'
import { OAuthProviderIcon } from '@campus-mall/ui/components/oauth-provider-icon'
import {
  createColumnHelper,
  rowSelectionFeature,
  tableFeatures,
} from '@tanstack/react-table'
import { KeyRound, Wallet } from 'lucide-react'

export const userTableFeatures = tableFeatures({
  rowSelectionFeature,
})

const columnHelper = createColumnHelper<typeof userTableFeatures, Account>()

interface BuildUserColumnsOptions {
  busyStatus: boolean
  selectionDisabled: boolean
  onOpenWallet: (account: Account) => void
  onResetPassword: (account: Account) => void
  onToggleStatus: (account: Account, target: AccountStatus) => void
}

export function buildUserColumns({
  busyStatus,
  selectionDisabled,
  onOpenWallet,
  onResetPassword,
  onToggleStatus,
}: BuildUserColumnsOptions) {
  return columnHelper.columns([
    columnHelper.display({
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          disabled={selectionDisabled}
          checked={
            table.getIsAllPageRowsSelected()
              ? true
              : table.getIsSomePageRowsSelected()
                ? 'indeterminate'
                : false
          }
          onCheckedChange={(checked) =>
            table.toggleAllPageRowsSelected(Boolean(checked))
          }
          aria-label="全选当前页"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          disabled={selectionDisabled}
          checked={row.getIsSelected()}
          onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
          aria-label={`选择 @${row.original.username}`}
        />
      ),
    }),
    columnHelper.display({
      id: 'account',
      header: '用户',
      cell: ({ row }) => {
        const acc = row.original
        const avatarSrc = resolveMediaUrl(acc.avatar_path)
        return (
          <div className="flex min-w-44 items-center gap-3">
            <Avatar className="size-9 shrink-0 ring-1 ring-border">
              {avatarSrc && <AvatarImage src={avatarSrc} alt={acc.nickname} />}
              <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                {getAccountInitials(acc.nickname, acc.username)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">
                {acc.nickname || acc.username}
              </p>
              <p className="font-mono-num truncate text-xs text-muted-foreground">
                @{acc.username} · ID {acc.id}
              </p>
            </div>
          </div>
        )
      },
    }),
    columnHelper.accessor('status', {
      header: '状态',
      cell: ({ getValue }) => {
        const active = getValue() === 'ACTIVE'
        return active ? (
          <Badge
            variant="outline"
            className="rounded-full border-emerald-500/25 bg-status-open-soft px-2.5 py-0.5 text-[11px] font-medium text-status-open"
          >
            启用
          </Badge>
        ) : (
          <Badge
            variant="secondary"
            className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
          >
            已禁用
          </Badge>
        )
      },
    }),
    columnHelper.accessor('auth_methods', {
      header: '登录方式',
      cell: ({ getValue }) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {getValue().map((method) => (
            <Badge
              key={method}
              variant="outline"
              className="gap-1 rounded-full border-border/80 bg-white px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground"
            >
              {method === 'password' ? (
                <KeyRound className="size-3" />
              ) : (
                <OAuthProviderIcon provider={method} className="size-3" />
              )}
              {AUTH_METHOD_LABELS[method]}
            </Badge>
          ))}
        </div>
      ),
    }),
    columnHelper.accessor('created_at', {
      header: '注册时间',
      cell: ({ getValue }) => (
        <span className="font-mono-num whitespace-nowrap text-xs text-muted-foreground">
          {formatDateTime(getValue())}
        </span>
      ),
    }),
    columnHelper.display({
      id: 'actions',
      header: () => <span className="block text-right">操作</span>,
      cell: ({ row }) => {
        const acc = row.original
        const active = acc.status === 'ACTIVE'
        const canResetPassword = acc.auth_methods.includes('password')
        return (
          <div className="flex items-center justify-end gap-1 whitespace-nowrap">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={selectionDisabled}
              onClick={() => onOpenWallet(acc)}
              className="h-8 rounded-full px-2.5 text-xs text-primary hover:bg-primary/10"
            >
              <Wallet className="size-3.5" />
              钱包 / 调账
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={selectionDisabled || !canResetPassword}
              title={
                canResetPassword
                  ? undefined
                  : '纯第三方登录账号未设置本地密码，无法重置'
              }
              onClick={() => onResetPassword(acc)}
              className="h-8 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <KeyRound className="size-3.5" />
              重置密码
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busyStatus || selectionDisabled}
              onClick={() =>
                onToggleStatus(acc, active ? 'DISABLED' : 'ACTIVE')
              }
              className={`h-8 rounded-full px-2.5 text-xs ${
                active
                  ? 'text-destructive hover:bg-destructive/10 hover:text-destructive'
                  : 'text-emerald-700 hover:bg-emerald-500/10 hover:text-emerald-700'
              }`}
            >
              {active ? '禁用' : '启用'}
            </Button>
          </div>
        )
      },
    }),
  ])
}

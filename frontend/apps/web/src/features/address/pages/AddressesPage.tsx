import { useState } from 'react'
import {
  ADDRESS_RULES,
  captureSessionIdentity,
  isSameSession,
  type Address,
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
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { PRISM_EASE } from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import {
  CheckCircle2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { AddressFormDialog } from '@/features/address/components/AddressFormDialog'
import {
  useAddresses,
  useDeleteAddress,
  useSetDefaultAddress,
} from '@/features/address/queries'
import { useAuthStore } from '@/lib/runtime'

export function AddressesPage() {
  const addressesQuery = useAddresses()
  const setDefault = useSetDefaultAddress()
  const deleteAddress = useDeleteAddress()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Address | null>(null)
  const [deleting, setDeleting] = useState<Address | null>(null)

  const addresses = addressesQuery.data ?? []
  const listReady = addressesQuery.isSuccess
  const quotaReached = listReady && addresses.length >= ADDRESS_RULES.maxAddresses
  const isBusy = setDefault.isPending || deleteAddress.isPending

  const openCreate = () => {
    if (!listReady || quotaReached) {
      return
    }
    setEditing(null)
    setDialogOpen(true)
  }

  const openEdit = (address: Address) => {
    setEditing(address)
    setDialogOpen(true)
  }

  const handleSetDefault = (id: string) => {
    const started = captureSessionIdentity(useAuthStore)
    setDefault.mutate(id, {
      onSuccess: () => {
        if (isSameSession(useAuthStore, started)) {
          toast.success('已设为默认收货地址')
        }
      },
    })
  }

  const handleDeleteConfirm = () => {
    if (!deleting) {
      return
    }
    const targetId = deleting.id
    const started = captureSessionIdentity(useAuthStore)
    deleteAddress.mutate(targetId, {
      onSuccess: () => {
        if (!isSameSession(useAuthStore, started)) {
          return
        }
        setDeleting(null)
        toast.success('收货地址已删除')
      },
    })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: PRISM_EASE.enter }}
      className="mx-auto max-w-4xl space-y-4"
    >
      <section className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MapPin className="size-5" />
          </span>
          <div>
            <h1 className="font-display text-lg font-bold text-foreground">
              收货地址
            </h1>
            <p className="font-mono-num text-xs text-muted-foreground">
              {listReady
                ? `已保存 ${addresses.length} / ${ADDRESS_RULES.maxAddresses} 条校园配送地址`
                : `最多可保存 ${ADDRESS_RULES.maxAddresses} 条校园配送地址`}
            </p>
          </div>
        </div>

        <Button
          type="button"
          disabled={!listReady || quotaReached}
          onClick={openCreate}
          className="prism-primary-btn prism-glint h-9.5 rounded-full border-0 px-4 text-sm font-medium disabled:opacity-55"
        >
          <Plus className="size-4" />
          新增地址
        </Button>
      </section>

      {addressesQuery.isLoading ? (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {Array.from({ length: 2 }).map((_, index) => (
            <Skeleton key={index} className="h-36 w-full rounded-2xl" />
          ))}
        </div>
      ) : addressesQuery.isError ? (
        <section className="glass-card flex flex-col items-center gap-3 rounded-[2rem] px-6 py-14 text-center">
          <MapPin className="size-10 text-muted-foreground/60" />
          <p className="text-sm font-medium text-foreground">
            收货地址加载失败
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void addressesQuery.refetch()}
            className="rounded-full bg-white px-4"
          >
            <RefreshCw className="size-3.5" />
            重试
          </Button>
        </section>
      ) : addresses.length === 0 ? (
        <section className="glass-card flex flex-col items-center gap-4 rounded-[2rem] px-6 py-16 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MapPin className="size-8" strokeWidth={1.6} />
          </span>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-bold text-foreground">
              还没有收货地址
            </h2>
            <p className="text-sm text-muted-foreground">
              添加宿舍楼栋与门牌号，后续宿舍配送下单时可直接选用
            </p>
          </div>
          <Button
            type="button"
            onClick={openCreate}
            className="prism-primary-btn prism-glint rounded-full border-0 px-6"
          >
            <Plus className="size-4" />
            添加第一条地址
          </Button>
        </section>
      ) : (
        <section className="grid gap-3.5 sm:grid-cols-2">
          {addresses.map((address) => (
            <article
              key={address.id}
              className={`glass-card flex h-full flex-col justify-between gap-4 rounded-2xl p-4 sm:p-5 ${
                address.is_default ? 'ring-1 ring-primary/30' : ''
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <h2 className="truncate text-base font-semibold text-foreground">
                      {address.recipient_name}
                    </h2>
                    {address.is_default && (
                      <Badge className="shrink-0 rounded-full bg-primary/12 px-2.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/12">
                        默认
                      </Badge>
                    )}
                  </div>
                  <span className="font-mono-num inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Phone className="size-3" />
                    {address.phone}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-foreground/90">
                  {address.building} · {address.room}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                {address.is_default ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                    <CheckCircle2 className="size-3.5" />
                    当前默认地址
                  </span>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => handleSetDefault(address.id)}
                    className="h-8 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-primary/10 hover:text-primary"
                  >
                    设为默认
                  </Button>
                )}

                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => openEdit(address)}
                    className="h-8 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-white hover:text-foreground"
                  >
                    <Pencil className="size-3.5" />
                    编辑
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => setDeleting(address)}
                    className="h-8 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                    删除
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      <AddressFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        address={editing}
        existingCount={addresses.length}
      />

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null)
          }
        }}
      >
        <AlertDialogContent className="glass-panel rounded-[1.75rem]">
          <AlertDialogHeader>
            <AlertDialogTitle>删除收货地址</AlertDialogTitle>
            <AlertDialogDescription>
              确定删除「{deleting?.building} {deleting?.room}（
              {deleting?.recipient_name}）」吗？
              {deleting?.is_default && addresses.length > 1
                ? ' 删除后将自动把最新一条其他地址设为默认。'
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">取消</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteAddress.isPending}
              onClick={(event) => {
                event.preventDefault()
                handleDeleteConfirm()
              }}
              className="rounded-full bg-destructive text-white hover:bg-destructive/90"
            >
              {deleteAddress.isPending ? '删除中...' : '确认删除'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  )
}

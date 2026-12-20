import { useEffect, useState } from 'react'
import { STORE_RULES, formatDateTime } from '@campus-mall/shared'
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
import { Label } from '@campus-mall/ui/components/label'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { StoreStatusBadge } from '@campus-mall/ui/components/store-status-badge'
import { Switch } from '@campus-mall/ui/components/switch'
import { Textarea } from '@campus-mall/ui/components/textarea'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, RefreshCw, Save, Store } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { BusinessHoursField } from '@/features/store/components/BusinessHoursField'
import { useAdminStore, useUpdateAdminStore } from '@/features/store/queries'
import {
  storeSettingsSchema,
  type StoreSettingsFormValues,
} from '@/features/store/schemas'

export function StoreSettingsPage() {
  const storeQuery = useAdminStore()
  const updateStore = useUpdateAdminStore()
  const [confirmCloseValues, setConfirmCloseValues] =
    useState<StoreSettingsFormValues | null>(null)

  const form = useForm<StoreSettingsFormValues>({
    resolver: zodResolver(storeSettingsSchema),
    defaultValues: {
      name: '',
      status: 'OPEN',
      business_hours: '',
      pickup_address: '',
      contact_phone: '',
      notice: '',
    },
  })

  const store = storeQuery.data

  useEffect(() => {
    if (!store) {
      return
    }
    form.reset({
      name: store.name,
      status: store.status,
      business_hours: store.business_hours,
      pickup_address: store.pickup_address,
      contact_phone: store.contact_phone,
      notice: store.notice,
    })
  }, [store, form])

  const statusValue = useWatch({ control: form.control, name: 'status' })
  const noticeValue = useWatch({ control: form.control, name: 'notice' })

  const submitPayload = (values: StoreSettingsFormValues) => {
    updateStore.mutate(values, {
      onSuccess: () => {
        setConfirmCloseValues(null)
        toast.success('店铺设置已保存')
      },
    })
  }

  const handleSubmit = form.handleSubmit((values) => {
    if (!store) {
      return
    }
    if (store.status === 'OPEN' && values.status === 'CLOSED') {
      setConfirmCloseValues(values)
      return
    }
    submitPayload(values)
  })

  return (
    <div className="max-w-3xl space-y-4">
      <section className="solid-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Store className="size-4.5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">店铺设置</h2>
            <p className="text-xs text-muted-foreground">
              维护门店资料、营业状态与置顶公告；打烊期间暂停接受新订单
            </p>
          </div>
        </div>
        {store && <StoreStatusBadge status={store.status} />}
      </section>

      {store ? (
        <form
          onSubmit={handleSubmit}
          className="solid-panel space-y-5 rounded-2xl p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-border/80 bg-muted/35 p-4">
            <div className="space-y-0.5">
              <Label
                htmlFor="store-status-switch"
                className="text-sm font-semibold text-foreground"
              >
                {statusValue === 'OPEN' ? '当前营业中' : '当前已打烊'}
              </Label>
              <p className="text-xs text-muted-foreground">
                {statusValue === 'OPEN'
                  ? 'C 端可正常创建新订单'
                  : '将阻断 C 端创建新订单，不影响待支付单继续支付或退款'}
              </p>
            </div>
            <Controller
              control={form.control}
              name="status"
              render={({ field }) => (
                <Switch
                  id="store-status-switch"
                  checked={field.value === 'OPEN'}
                  onCheckedChange={(checked) =>
                    field.onChange(checked ? 'OPEN' : 'CLOSED')
                  }
                />
              )}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex h-5 items-center">
                <Label htmlFor="store-name">店铺名称</Label>
              </div>
              <Input
                id="store-name"
                maxLength={STORE_RULES.nameMax}
                placeholder="例如：校园超市"
                className="rounded-xl bg-white"
                {...form.register('name')}
              />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Controller
                control={form.control}
                name="business_hours"
                render={({ field }) => (
                  <BusinessHoursField
                    id="store-hours"
                    value={field.value}
                    maxLength={STORE_RULES.businessHoursMax}
                    onChange={field.onChange}
                  />
                )}
              />
              {form.formState.errors.business_hours && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.business_hours.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="store-pickup">自提点地址</Label>
              <Input
                id="store-pickup"
                maxLength={STORE_RULES.pickupAddressMax}
                placeholder="例如：学生活动中心一楼北侧"
                className="rounded-xl bg-white"
                {...form.register('pickup_address')}
              />
              {form.formState.errors.pickup_address && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.pickup_address.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="store-phone">联系电话</Label>
              <Input
                id="store-phone"
                maxLength={STORE_RULES.contactPhoneMax}
                placeholder="例如：13800138000"
                className="font-mono-num rounded-xl bg-white"
                {...form.register('contact_phone')}
              />
              {form.formState.errors.contact_phone && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.contact_phone.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="store-notice">置顶公告（留空即清除）</Label>
              <span className="font-mono-num text-[11px] text-muted-foreground">
                {noticeValue?.length ?? 0} / {STORE_RULES.noticeMax}
              </span>
            </div>
            <Textarea
              id="store-notice"
              rows={3}
              maxLength={STORE_RULES.noticeMax}
              placeholder="展示在 C 端商城顶部公告条"
              className="rounded-xl bg-white"
              {...form.register('notice')}
            />
            {form.formState.errors.notice && (
              <p className="text-xs text-destructive">
                {form.formState.errors.notice.message}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
            <span className="font-mono-num text-xs text-muted-foreground">
              {store?.updated_at
                ? `上次更新：${formatDateTime(store.updated_at)}`
                : ''}
            </span>
            <Button
              type="submit"
              disabled={updateStore.isPending}
              className="prism-primary-btn prism-glint rounded-full border-0 px-6"
            >
              {updateStore.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              保存设置
            </Button>
          </div>
        </form>
      ) : storeQuery.isError ? (
        <section className="solid-panel flex flex-col items-center gap-3 rounded-2xl px-6 py-14 text-center">
          <p className="text-sm font-medium text-foreground">
            店铺信息加载失败
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void storeQuery.refetch()}
            className="rounded-full bg-white px-4"
          >
            <RefreshCw className="size-3.5" />
            重试
          </Button>
        </section>
      ) : storeQuery.fetchStatus === 'paused' ? (
        <section className="solid-panel flex flex-col items-center gap-3 rounded-2xl px-6 py-14 text-center">
          <p className="text-sm font-medium text-foreground">
            暂未获取店铺信息（网络已暂停）
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void storeQuery.refetch()}
            className="rounded-full bg-white px-4"
          >
            <RefreshCw className="size-3.5" />
            重试
          </Button>
        </section>
      ) : (
        <div className="solid-panel space-y-4 rounded-2xl p-6">
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      )}

      <AlertDialog
        open={Boolean(confirmCloseValues)}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmCloseValues(null)
          }
        }}
      >
        <AlertDialogContent className="glass-panel rounded-[1.75rem]">
          <AlertDialogHeader>
            <AlertDialogTitle>确认切换为已打烊？</AlertDialogTitle>
            <AlertDialogDescription>
              保存后店铺将立即进入打烊状态，暂停接受 C 端创建新订单（已创建的待支付订单仍可继续支付或取消）。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">取消</AlertDialogCancel>
            <AlertDialogAction
              disabled={updateStore.isPending}
              onClick={(event) => {
                event.preventDefault()
                if (confirmCloseValues) {
                  submitPayload(confirmCloseValues)
                }
              }}
              className="rounded-full bg-amber text-white hover:bg-amber/90"
            >
              {updateStore.isPending ? '保存中...' : '确认打烊'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

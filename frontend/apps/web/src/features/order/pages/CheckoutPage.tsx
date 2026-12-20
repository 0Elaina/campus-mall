import { useEffect, useMemo, useRef, type FormEvent } from 'react'
import {
  CART_RULES,
  ORDER_RULES,
  formatPrice,
  newIdempotencyKey,
  resolveMediaUrl,
  type CreateOrderPayload,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { Textarea } from '@campus-mall/ui/components/textarea'
import { zodResolver } from '@hookform/resolvers/zod'
import { PRISM_EASE } from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowLeft,
  Clock3,
  Loader2,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  Store,
  Truck,
} from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { useAddresses } from '@/features/address/queries'
import { useCart } from '@/features/cart/queries'
import { usePublicProduct } from '@/features/catalog/queries'
import { useCreateOrder } from '@/features/order/queries'
import {
  checkoutSchema,
  type CheckoutFormValues,
} from '@/features/order/schemas'
import { useStoreInfo } from '@/features/store/queries'
import { useAuthStore } from '@/lib/runtime'

interface CheckoutPreviewItem {
  productId: string
  name: string
  coverPath: string
  unitPriceCents: number
  quantity: number
  subtotalCents: number
}

export function CheckoutPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const account = useAuthStore((state) => state.session?.account)
  const idempotencyRef = useRef<{ fingerprint: string; key: string } | null>(
    null,
  )

  const isDirect = searchParams.get('mode') === 'direct'
  const directProductId = isDirect ? searchParams.get('product_id') ?? '' : ''
  const rawQty = Number(searchParams.get('quantity') ?? '1')
  const directQuantity =
    Number.isInteger(rawQty) &&
    rawQty >= 1 &&
    rawQty <= CART_RULES.maxItemQuantity
      ? rawQty
      : 1

  const storeQuery = useStoreInfo()
  const cartQuery = useCart()
  const addressesQuery = useAddresses()
  const productQuery = usePublicProduct(
    isDirect && directProductId ? directProductId : undefined,
  )
  const createOrder = useCreateOrder()

  const addresses = useMemo(
    () => addressesQuery.data ?? [],
    [addressesQuery.data],
  )
  const storeClosed = storeQuery.data?.status === 'CLOSED'

  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      fulfillment_type: 'DELIVERY',
      address_id: '',
      recipient_name: account?.nickname || '',
      recipient_phone: '',
      remark: '',
    },
  })

  const fulfillmentType = useWatch({
    control: form.control,
    name: 'fulfillment_type',
  })
  const selectedAddressId = useWatch({
    control: form.control,
    name: 'address_id',
  })

  useEffect(() => {
    if (addresses.length === 0) {
      return
    }
    const current = form.getValues('address_id')
    if (current && addresses.some((a) => a.id === current)) {
      return
    }
    const defaultAddr = addresses.find((a) => a.is_default) ?? addresses[0]
    form.setValue('address_id', defaultAddr.id, { shouldDirty: false })
  }, [addresses, form])

  const previewItems: CheckoutPreviewItem[] = isDirect
    ? productQuery.data
      ? [
          {
            productId: productQuery.data.id,
            name: productQuery.data.name,
            coverPath: productQuery.data.cover_path,
            unitPriceCents: productQuery.data.price_cents,
            quantity: directQuantity,
            subtotalCents: productQuery.data.price_cents * directQuantity,
          },
        ]
      : []
    : (cartQuery.data?.items ?? [])
        .filter((item) => item.selected && item.available)
        .map((item) => ({
          productId: item.product_id,
          name: item.product_name,
          coverPath: item.cover_path,
          unitPriceCents: item.price_cents,
          quantity: item.quantity,
          subtotalCents: item.subtotal_cents,
        }))

  const totalAmountCents = previewItems.reduce(
    (sum, item) => sum + item.subtotalCents,
    0,
  )
  const totalCount = previewItems.reduce((sum, item) => sum + item.quantity, 0)
  const itemsLoading = isDirect ? productQuery.isLoading : cartQuery.isLoading

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    void form.handleSubmit((values) => {
      if (storeClosed || previewItems.length === 0) {
        return
      }
      const payload: CreateOrderPayload = {
        source: isDirect ? 'DIRECT' : 'CART',
        fulfillment_type: values.fulfillment_type,
        ...(values.fulfillment_type === 'DELIVERY'
          ? { address_id: values.address_id }
          : {
              recipient_name: values.recipient_name.trim(),
              recipient_phone: values.recipient_phone.trim(),
            }),
        ...(values.remark.trim() ? { remark: values.remark.trim() } : {}),
        ...(isDirect
          ? {
              items: [
                {
                  product_id: directProductId,
                  quantity: directQuantity,
                },
              ],
            }
          : {}),
      }

      const fingerprint = JSON.stringify(payload)
      if (idempotencyRef.current?.fingerprint !== fingerprint) {
        idempotencyRef.current = { fingerprint, key: newIdempotencyKey() }
      }

      createOrder.mutate(
        { payload, idempotencyKey: idempotencyRef.current.key },
        {
          onSuccess: (order) => {
            idempotencyRef.current = null
            toast.success('订单已创建，请尽快完成代币支付')
            void navigate(`/orders/${encodeURIComponent(order.order_no)}`, {
              replace: true,
            })
          },
        },
      )
    })(event)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: PRISM_EASE.enter }}
      className="mx-auto max-w-4xl space-y-4"
    >
      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => navigate(-1)}
          className="rounded-full px-3 text-muted-foreground hover:bg-white/75 hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          返回
        </Button>
        <h1 className="font-display text-xl font-bold text-foreground">
          确认订单
        </h1>
        <span className="w-16" aria-hidden="true" />
      </div>

      {storeClosed && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-soft/75 px-4 py-3 text-xs text-amber-foreground sm:text-sm">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0 text-amber" />
            当前店铺已打烊，暂停接受新订单
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={storeQuery.isFetching}
            onClick={() => void storeQuery.refetch()}
            className="h-7.5 rounded-full bg-white px-3 text-xs text-foreground"
          >
            <RefreshCw
              className={`size-3.5 ${storeQuery.isFetching ? 'animate-spin' : ''}`}
            />
            刷新状态
          </Button>
        </div>
      )}

      {itemsLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-36 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      ) : previewItems.length === 0 ? (
        <section className="glass-card flex flex-col items-center gap-4 rounded-[2rem] px-6 py-16 text-center">
          <Package className="size-10 text-muted-foreground/60" />
          <p className="text-sm font-medium text-foreground">
            {isDirect ? '商品不存在或已下架' : '购物车没有已勾选的可购商品'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Button
              asChild
              variant="outline"
              className="rounded-full bg-white px-5"
            >
              <Link to="/orders">查看我的订单</Link>
            </Button>
            <Button
              asChild
              className="prism-primary-btn rounded-full border-0 px-6"
            >
              <Link to={isDirect ? '/' : '/cart'}>
                {isDirect ? '返回货架' : '返回购物车'}
              </Link>
            </Button>
          </div>
        </section>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 履约方式 */}
          <section className="glass-card space-y-4 rounded-[1.75rem] p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-foreground">履约方式</h2>
            <div className="grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant={fulfillmentType === 'DELIVERY' ? 'default' : 'outline'}
                onClick={() => form.setValue('fulfillment_type', 'DELIVERY')}
                className={`h-11 rounded-2xl ${
                  fulfillmentType === 'DELIVERY'
                    ? 'prism-primary-btn border-0'
                    : 'bg-white/80 hover:bg-white'
                }`}
              >
                <Truck className="size-4" />
                宿舍配送
              </Button>
              <Button
                type="button"
                variant={fulfillmentType === 'PICKUP' ? 'default' : 'outline'}
                onClick={() => form.setValue('fulfillment_type', 'PICKUP')}
                className={`h-11 rounded-2xl ${
                  fulfillmentType === 'PICKUP'
                    ? 'prism-primary-btn border-0'
                    : 'bg-white/80 hover:bg-white'
                }`}
              >
                <Store className="size-4" />
                到店自提
              </Button>
            </div>

            {fulfillmentType === 'DELIVERY' ? (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    选择宿舍收货地址
                  </span>
                  <Link
                    to="/addresses"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <Plus className="size-3.5" />
                    管理地址
                  </Link>
                </div>

                {addressesQuery.isLoading ? (
                  <Skeleton className="h-20 w-full rounded-2xl" />
                ) : addresses.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-white/60 p-6 text-center">
                    <MapPin className="size-6 text-muted-foreground/60" />
                    <p className="text-xs text-muted-foreground">
                      暂无校园收货地址，请先添加后再提交配送订单
                    </p>
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="rounded-full bg-white"
                    >
                      <Link to="/addresses">去添加地址</Link>
                    </Button>
                  </div>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {addresses.map((addr) => {
                      const active = selectedAddressId === addr.id
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() =>
                            form.setValue('address_id', addr.id, {
                              shouldValidate: true,
                            })
                          }
                          className={`flex flex-col items-start gap-1 rounded-2xl border p-3.5 text-left transition ${
                            active
                              ? 'border-primary bg-primary/6 ring-1 ring-primary/25'
                              : 'border-border/80 bg-white/75 hover:bg-white'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-foreground">
                              {addr.recipient_name}
                            </span>
                            <span className="font-mono-num shrink-0 text-xs text-muted-foreground">
                              {addr.phone}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {addr.building} · {addr.room}
                          </p>
                        </button>
                      )
                    })}
                  </div>
                )}
                {form.formState.errors.address_id && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.address_id.message}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-4 pt-1">
                {storeQuery.data && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl border border-border/70 bg-white/65 px-4 py-3 text-xs text-muted-foreground">
                    {storeQuery.data.pickup_address && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="size-3.5 text-primary" />
                        自提点：{storeQuery.data.pickup_address}
                      </span>
                    )}
                    {storeQuery.data.business_hours && (
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 className="size-3.5 text-sky-600" />
                        营业时间：{storeQuery.data.business_hours}
                      </span>
                    )}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="pickup-name">取货联系人</Label>
                    <Input
                      id="pickup-name"
                      placeholder="请输入姓名"
                      className="rounded-xl bg-white/85"
                      {...form.register('recipient_name')}
                    />
                    {form.formState.errors.recipient_name && (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.recipient_name.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pickup-phone">联系电话</Label>
                    <Input
                      id="pickup-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={11}
                      placeholder="11 位手机号"
                      className="font-mono-num rounded-xl bg-white/85"
                      {...form.register('recipient_phone')}
                    />
                    {form.formState.errors.recipient_phone && (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.recipient_phone.message}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 商品清单 */}
          <section className="glass-card space-y-3 rounded-[1.75rem] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">商品清单</h2>
              <span className="font-mono-num text-xs text-muted-foreground">
                共 {totalCount} 件
              </span>
            </div>

            <div className="divide-y divide-border/60">
              {previewItems.map((item) => {
                const coverSrc = resolveMediaUrl(item.coverPath)
                return (
                  <div
                    key={item.productId}
                    className="flex items-center gap-3.5 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="size-14 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-sky-50 via-white to-indigo-50/80">
                      {coverSrc ? (
                        <img
                          src={coverSrc}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-primary/35">
                          <Package className="size-5" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {item.name}
                      </p>
                      <p className="font-mono-num mt-0.5 text-xs text-muted-foreground">
                        {formatPrice(item.unitPriceCents)} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono-num shrink-0 text-sm font-semibold text-foreground">
                      {formatPrice(item.subtotalCents)}
                    </span>
                  </div>
                )
              })}
            </div>
          </section>

          {/* 备注 */}
          <section className="glass-card space-y-2 rounded-[1.75rem] p-5 sm:p-6">
            <Label htmlFor="checkout-remark">订单备注（可选）</Label>
            <Textarea
              id="checkout-remark"
              rows={2}
              maxLength={ORDER_RULES.remarkMax}
              placeholder="例如：放宿舍门口即可"
              className="rounded-xl bg-white/85"
              {...form.register('remark')}
            />
            {form.formState.errors.remark && (
              <p className="text-xs text-destructive">
                {form.formState.errors.remark.message}
              </p>
            )}
          </section>

          {/* 底部提交栏 */}
          <section className="glass-card prism-edge flex flex-wrap items-center justify-between gap-4 rounded-[1.5rem] px-5 py-4">
            <div className="space-y-0.5">
              <p className="text-xs text-muted-foreground">
                应付金额（1 代币 = ¥1.00）
              </p>
              <p className="font-mono-num text-2xl font-bold text-foreground">
                {formatPrice(totalAmountCents)}
              </p>
            </div>

            <Button
              type="submit"
              disabled={storeClosed || createOrder.isPending}
              className="prism-primary-btn prism-glint h-11 rounded-full border-0 px-7 text-sm font-medium"
            >
              {createOrder.isPending && (
                <Loader2 className="size-4 animate-spin" />
              )}
              {storeClosed ? '店铺已打烊' : '提交订单'}
            </Button>
          </section>
        </form>
      )}
    </motion.div>
  )
}

import { useState } from 'react'
import {
  CART_RULES,
  CATALOG_RULES,
  formatPrice,
  isApiError,
  resolveMediaUrl,
} from '@campus-mall/shared'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import { Skeleton } from '@campus-mall/ui/components/skeleton'
import { StoreStatusBadge } from '@campus-mall/ui/components/store-status-badge'
import { PRISM_EASE } from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  Clock3,
  Loader2,
  MapPin,
  Package,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { QuantityStepper } from '@campus-mall/ui/components/quantity-stepper'
import { useAddToCart } from '@/features/cart/queries'
import {
  usePublicCategories,
  usePublicProduct,
} from '@/features/catalog/queries'
import { useStoreInfo } from '@/features/store/queries'
import { useAuthStore } from '@/lib/runtime'

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const isSignedIn = useAuthStore((state) => Boolean(state.session))
  const productQuery = usePublicProduct(id)
  const categoriesQuery = usePublicCategories()
  const { data: store } = useStoreInfo()
  const addToCart = useAddToCart()

  const [prevProductId, setPrevProductId] = useState(id)
  const [quantity, setQuantity] = useState(1)

  if (prevProductId !== id) {
    setPrevProductId(id)
    setQuantity(1)
  }

  const categoryName = categoriesQuery.data?.find(
    (item) => item.id === productQuery.data?.category_id,
  )?.name

  if (productQuery.isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-5">
        <Skeleton className="h-9 w-24 rounded-full" />
        <div className="glass-card grid gap-8 rounded-[2rem] p-6 md:grid-cols-12 md:p-8">
          <Skeleton className="aspect-square w-full rounded-2xl md:col-span-5" />
          <div className="space-y-4 md:col-span-7">
            <Skeleton className="h-5 w-24 rounded-full" />
            <Skeleton className="h-9 w-3/4 rounded-xl" />
            <Skeleton className="h-10 w-32 rounded-xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    )
  }

  if (productQuery.isError) {
    const isNotFound =
      isApiError(productQuery.error) && productQuery.error.status === 404

    return (
      <section className="glass-card mx-auto flex max-w-md flex-col items-center gap-4 rounded-[2rem] p-10 text-center">
        <Package className="size-10 text-muted-foreground/60" />
        <h1 className="font-display text-xl font-bold text-foreground">
          {isNotFound ? '商品不存在或已下架' : '商品信息加载失败'}
        </h1>
        <div className="flex items-center gap-2.5">
          {!isNotFound && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void productQuery.refetch()}
              className="rounded-full bg-white px-4"
            >
              <RefreshCw className="size-3.5" />
              重试
            </Button>
          )}
          <Button
            asChild
            size="sm"
            className="prism-primary-btn rounded-full border-0 px-5"
          >
            <Link to="/">返回首页</Link>
          </Button>
        </div>
      </section>
    )
  }

  const product = productQuery.data
  if (!product) {
    return null
  }

  const coverSrc = resolveMediaUrl(product.cover_path)
  const soldOut = product.stock <= 0
  const lowStock =
    !soldOut && product.stock <= CATALOG_RULES.lowStockThreshold
  const maxAddQty = Math.max(
    1,
    Math.min(CART_RULES.maxItemQuantity, product.stock),
  )
  const effectiveQty = Math.min(quantity, maxAddQty)

  const handleAddToCart = () => {
    if (soldOut || addToCart.isPending) {
      return
    }
    if (!isSignedIn) {
      void navigate('/login', {
        state: { from: `${location.pathname}${location.search}` },
      })
      return
    }
    addToCart.mutate(
      { product_id: product.id, quantity: effectiveQty },
      {
        onSuccess: () => {
          toast.success(`已加入购物车（${effectiveQty} 件）`, {
            action: {
              label: '查看购物车',
              onClick: () => void navigate('/cart'),
            },
          })
        },
      },
    )
  }

  const handleBuyNow = () => {
    if (soldOut) {
      return
    }
    const checkoutUrl = `/checkout?mode=direct&product_id=${encodeURIComponent(product.id)}&quantity=${effectiveQty}`
    if (!isSignedIn) {
      void navigate('/login', { state: { from: checkoutUrl } })
      return
    }
    void navigate(checkoutUrl)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: PRISM_EASE.enter }}
      className="mx-auto max-w-5xl space-y-5"
    >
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

      <article className="glass-card prism-edge grid gap-7 overflow-hidden rounded-[2rem] p-5 sm:p-7 md:grid-cols-12 md:gap-9 md:p-8">
        <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-gradient-to-br from-sky-50 via-white to-indigo-50/80 md:col-span-5">
          {coverSrc ? (
            <img
              src={coverSrc}
              alt={product.name}
              className={`h-full w-full object-cover ${
                soldOut ? 'opacity-70 grayscale-[25%]' : ''
              }`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-primary/35">
              <Package className="size-16" strokeWidth={1.4} />
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-6 md:col-span-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {categoryName && (
                <Badge
                  variant="secondary"
                  className="rounded-full bg-primary/10 px-3 py-0.5 text-xs font-medium text-primary"
                >
                  {categoryName}
                </Badge>
              )}
              {soldOut ? (
                <Badge
                  variant="secondary"
                  className="rounded-full bg-slate-900/80 px-3 py-0.5 text-xs font-medium text-white"
                >
                  已售罄
                </Badge>
              ) : lowStock ? (
                <Badge
                  variant="outline"
                  className="rounded-full border-amber-500/30 bg-amber-soft px-3 py-0.5 text-xs font-medium text-amber-foreground"
                >
                  仅剩 {product.stock} 件
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="rounded-full border-emerald-500/20 bg-status-open-soft px-3 py-0.5 text-xs font-medium text-status-open"
                >
                  库存充足
                </Badge>
              )}
            </div>

            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {product.name}
            </h1>

            <div className="flex flex-wrap items-baseline gap-4 rounded-2xl border border-white/80 bg-white/65 px-4 py-3.5">
              <span className="font-mono-num text-3xl font-bold text-foreground">
                {formatPrice(product.price_cents)}
              </span>
              <span className="font-mono-num text-xs text-muted-foreground">
                库存 {product.stock} 件
              </span>
              <span className="font-mono-num text-xs text-muted-foreground">
                已售 {product.sales_count} 件
              </span>
            </div>

            {product.description && (
              <div className="space-y-1.5">
                <h2 className="text-xs font-medium text-muted-foreground">
                  商品简介
                </h2>
                <p className="whitespace-pre-wrap text-sm leading-7 text-foreground/90">
                  {product.description}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <QuantityStepper
                value={effectiveQty}
                min={1}
                max={maxAddQty}
                disabled={soldOut || addToCart.isPending}
                onChange={setQuantity}
              />

              <Button
                type="button"
                disabled={soldOut || addToCart.isPending}
                onClick={handleAddToCart}
                variant="outline"
                className="h-10 flex-1 rounded-full bg-white px-5 text-sm font-medium sm:min-w-36 sm:flex-initial"
              >
                {addToCart.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ShoppingBag className="size-4" />
                )}
                {soldOut ? '已售罄' : '加入购物车'}
              </Button>

              <Button
                type="button"
                disabled={soldOut}
                onClick={handleBuyNow}
                className="prism-primary-btn prism-glint h-10 flex-1 rounded-full border-0 px-6 text-sm font-medium sm:min-w-36 sm:flex-initial"
              >
                立即购买
              </Button>
            </div>

            {store && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-border/70 bg-white/55 px-4 py-3 text-xs text-muted-foreground">
                <StoreStatusBadge status={store.status} size="sm" />
                {store.business_hours && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="size-3.5 text-primary" />
                    {store.business_hours}
                  </span>
                )}
                {store.pickup_address && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-3.5 text-sky-600" />
                    {store.pickup_address}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </article>
    </motion.div>
  )
}

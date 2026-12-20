import {
  CATALOG_RULES,
  captureSessionIdentity,
  formatPrice,
  isSameSession,
  resolveMediaUrl,
  type Product,
} from '@campus-mall/shared'
import { Badge } from '@campus-mall/ui/components/badge'
import { Button } from '@campus-mall/ui/components/button'
import { PRISM_SPRING } from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import { Loader2, Package, Plus } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useAddToCart } from '@/features/cart/queries'
import { useAuthStore } from '@/lib/runtime'

interface ProductCardProps {
  product: Product
  categoryName?: string
}

export function ProductCard({ product, categoryName }: ProductCardProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const isSignedIn = useAuthStore((state) => Boolean(state.session))
  const addToCart = useAddToCart()

  const coverSrc = resolveMediaUrl(product.cover_path)
  const soldOut = product.stock <= 0
  const lowStock =
    !soldOut && product.stock <= CATALOG_RULES.lowStockThreshold

  const handleQuickAdd = () => {
    if (soldOut || addToCart.isPending) {
      return
    }
    if (!isSignedIn) {
      void navigate('/login', {
        state: { from: `${location.pathname}${location.search}` },
      })
      return
    }
    const started = captureSessionIdentity(useAuthStore)
    addToCart.mutate(
      { product_id: product.id, quantity: 1 },
      {
        onSuccess: () => {
          if (isSameSession(useAuthStore, started)) {
            toast.success(`已加入购物车：${product.name}`)
          }
        },
      },
    )
  }

  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={PRISM_SPRING.tactile}
      className="glass-card prism-glint group flex h-full flex-col overflow-hidden rounded-[1.5rem] p-3 transition-shadow hover:shadow-md"
    >
      <Link
        to={`/products/${product.id}`}
        className="flex flex-1 flex-col"
      >
        <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-gradient-to-br from-sky-50 via-white to-indigo-50/80">
          {coverSrc ? (
            <img
              src={coverSrc}
              alt={product.name}
              loading="lazy"
              className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                soldOut ? 'opacity-65 grayscale-[25%]' : ''
              }`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-primary/35">
              <Package className="size-10" strokeWidth={1.5} />
            </div>
          )}

          {soldOut ? (
            <Badge
              variant="secondary"
              className="absolute top-2.5 left-2.5 rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm"
            >
              已售罄
            </Badge>
          ) : lowStock ? (
            <Badge
              variant="outline"
              className="absolute top-2.5 left-2.5 rounded-full border-amber-500/30 bg-white/88 px-2.5 py-0.5 text-[11px] font-medium text-amber-foreground backdrop-blur-sm"
            >
              仅剩 {product.stock}
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col gap-1 px-1.5 pt-3.5">
          {categoryName && (
            <p className="truncate text-[11px] font-medium text-primary/80">
              {categoryName}
            </p>
          )}
          <h3 className="line-clamp-2 text-sm leading-snug font-semibold text-foreground transition-colors group-hover:text-primary">
            {product.name}
          </h3>
        </div>
      </Link>

      <div className="flex items-center justify-between gap-2 px-1.5 pt-3 pb-0.5">
        <div className="flex min-w-0 flex-col">
          <span className="font-mono-num text-base font-bold leading-tight text-foreground">
            {formatPrice(product.price_cents)}
          </span>
          <span className="font-mono-num mt-0.5 text-[11px] text-muted-foreground">
            已售 {product.sales_count}
          </span>
        </div>

        <Button
          type="button"
          size="icon-sm"
          disabled={soldOut || addToCart.isPending}
          onClick={handleQuickAdd}
          aria-label={soldOut ? `${product.name} 已售罄` : `将 ${product.name} 加入购物车`}
          className="prism-primary-btn shrink-0 rounded-full border-0 disabled:bg-slate-200 disabled:text-muted-foreground disabled:shadow-none disabled:opacity-100"
        >
          {addToCart.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Plus className="size-4" />
          )}
        </Button>
      </div>
    </motion.article>
  )
}

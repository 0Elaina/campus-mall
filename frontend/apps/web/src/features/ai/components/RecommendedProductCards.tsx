import { useState } from 'react'
import {
  formatPrice,
  resolveMediaUrl,
  type AiRecommendedProduct,
} from '@campus-mall/shared'
import { Button } from '@campus-mall/ui/components/button'
import { Package, ShoppingBag } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { useAddToCart } from '@/features/cart/queries'

export interface RecommendedProductCardsProps {
  products: AiRecommendedProduct[]
  onNavigate?: () => void
}

export function RecommendedProductCards({
  products,
  onNavigate,
}: RecommendedProductCardsProps) {
  const addToCart = useAddToCart()
  const [addingId, setAddingId] = useState<string | null>(null)

  if (products.length === 0) {
    return null
  }

  return (
    <div className="grid w-full max-w-[92%] grid-cols-1 gap-2 sm:grid-cols-2">
      {products.map((item) => {
        const coverSrc = resolveMediaUrl(item.cover_path)
        const outOfStock = item.stock <= 0
        const isAdding = addingId === item.product_id

        return (
          <div
            key={item.product_id}
            className="flex items-center gap-2.5 rounded-2xl border border-white/85 bg-white/85 p-2.5 shadow-xs"
          >
            <Link
              to={`/products/${item.product_id}`}
              onClick={onNavigate}
              className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100"
            >
              {coverSrc ? (
                <img
                  src={coverSrc}
                  alt={item.name}
                  className="size-full object-cover"
                />
              ) : (
                <Package className="size-5 text-muted-foreground/60" />
              )}
            </Link>

            <div className="min-w-0 flex-1">
              <Link
                to={`/products/${item.product_id}`}
                onClick={onNavigate}
                className="line-clamp-1 text-xs font-semibold text-foreground hover:text-primary"
              >
                {item.name}
              </Link>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="font-mono-num text-xs font-bold text-primary">
                  {formatPrice(item.price_cents)}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={outOfStock || addToCart.isPending}
                  onClick={() => {
                    if (outOfStock || addToCart.isPending) return
                    setAddingId(item.product_id)
                    addToCart.mutate(
                      { product_id: item.product_id, quantity: 1 },
                      {
                        onSuccess: () => {
                          toast.success(`已将「${item.name}」加入购物车`)
                        },
                        onSettled: () => setAddingId(null),
                      },
                    )
                  }}
                  className="h-7 rounded-full bg-white px-2.5 text-[11px]"
                >
                  <ShoppingBag className="size-3" />
                  {outOfStock ? '缺货' : isAdding ? '加入中' : '加购'}
                </Button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

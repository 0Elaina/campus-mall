import {
  CATALOG_RULES,
  formatPrice,
  resolveMediaUrl,
  type Product,
} from '@campus-mall/shared'
import { Badge } from '@campus-mall/ui/components/badge'
import { PRISM_SPRING } from '@campus-mall/ui/lib/motion'
import { motion } from 'framer-motion'
import { Package } from 'lucide-react'
import { Link } from 'react-router'

interface ProductCardProps {
  product: Product
  categoryName?: string
}

export function ProductCard({ product, categoryName }: ProductCardProps) {
  const coverSrc = resolveMediaUrl(product.cover_path)
  const soldOut = product.stock <= 0
  const lowStock =
    !soldOut && product.stock <= CATALOG_RULES.lowStockThreshold

  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={PRISM_SPRING.tactile}
      className="h-full"
    >
      <Link
        to={`/products/${product.id}`}
        className="glass-card prism-glint group flex h-full flex-col overflow-hidden rounded-[1.5rem] p-3 transition-shadow hover:shadow-md"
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

        <div className="flex flex-1 flex-col justify-between gap-3 px-1.5 pt-3.5 pb-1">
          <div className="space-y-1">
            {categoryName && (
              <p className="truncate text-[11px] font-medium text-primary/80">
                {categoryName}
              </p>
            )}
            <h3 className="line-clamp-2 text-sm leading-snug font-semibold text-foreground transition-colors group-hover:text-primary">
              {product.name}
            </h3>
          </div>

          <div className="flex items-baseline justify-between gap-2 pt-1">
            <span className="font-mono-num text-base font-bold text-foreground">
              {formatPrice(product.price_cents)}
            </span>
            <span className="font-mono-num text-[11px] text-muted-foreground">
              已售 {product.sales_count}
            </span>
          </div>
        </div>
      </Link>
    </motion.article>
  )
}

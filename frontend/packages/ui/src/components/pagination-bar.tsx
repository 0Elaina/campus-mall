import { cn } from '@campus-mall/shared'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './button'

export interface PaginationBarProps {
  page: number
  pageSize: number
  total: number
  disabled?: boolean
  onPageChange: (nextPage: number) => void
  className?: string
}

export function PaginationBar({
  page,
  pageSize,
  total,
  disabled = false,
  onPageChange,
  className,
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  if (total === 0) {
    return null
  }

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground',
        className,
      )}
    >
      <p className="font-mono-num text-xs">
        共 <span className="font-medium text-foreground">{total}</span> 条 · 第{' '}
        <span className="font-medium text-foreground">{page}</span> /{' '}
        {totalPages} 页
      </p>

      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="h-8 rounded-full bg-white/80 px-3 text-xs"
        >
          <ChevronLeft className="size-3.5" />
          上一页
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="h-8 rounded-full bg-white/80 px-3 text-xs"
        >
          下一页
          <ChevronRight className="size-3.5" />
        </Button>
      </div>
    </div>
  )
}

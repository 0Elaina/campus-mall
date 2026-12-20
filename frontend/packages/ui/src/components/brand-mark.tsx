import { cn } from '@campus-mall/shared'
import { BrandIcon } from './brand-icon'

export interface BrandMarkProps {
  className?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  variant?: 'web' | 'admin'
  showIcon?: boolean
}

const SIZE_STYLES = {
  sm: { icon: 'size-6', text: 'text-[15px]', gap: 'gap-2' },
  md: { icon: 'size-7', text: 'text-[17px]', gap: 'gap-2.5' },
  lg: { icon: 'size-9', text: 'text-[22px]', gap: 'gap-3' },
  xl: { icon: 'size-11', text: 'text-[28px]', gap: 'gap-3.5' },
} as const

/**
 * 全站唯一英文品牌标识 Campus Mall
 * 采用 Sora 几何字标搭配折射棱镜图标
 */
export function BrandMark({
  className,
  size = 'md',
  variant = 'web',
  showIcon = true,
}: BrandMarkProps) {
  const styles = SIZE_STYLES[size]

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center select-none',
        styles.gap,
        className,
      )}
    >
      {showIcon && <BrandIcon variant={variant} className={styles.icon} />}
      <span
        className={cn(
          'font-display inline-flex items-baseline font-semibold tracking-[-0.035em] leading-none',
          styles.text,
        )}
      >
        <span className="text-foreground">Campus</span>
        <span className="brand-prism-text ml-[0.2em] font-bold">Mall</span>
      </span>
    </span>
  )
}

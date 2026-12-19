import { cn } from '@campus-mall/shared'

type BrandMarkSize = 'sm' | 'md' | 'lg' | 'hero'
type BrandMarkElement = 'span' | 'h1' | 'h2' | 'p'

interface BrandMarkProps {
  size?: BrandMarkSize
  as?: BrandMarkElement
  className?: string
}

const SIZE_CLASSES: Record<
  BrandMarkSize,
  { root: string; serif: string }
> = {
  sm: {
    root: 'text-[17px] leading-none',
    serif: 'text-[1.18em]',
  },
  md: {
    root: 'text-2xl leading-none',
    serif: 'text-[1.16em]',
  },
  lg: {
    root: 'text-[2.6rem] leading-[1.02]',
    serif: 'text-[1.16em]',
  },
  hero: {
    root: 'text-[3.1rem] leading-[1.02] sm:text-[4.25rem]',
    serif: 'text-[1.14em]',
  },
}

export function BrandMark({
  size = 'md',
  as: Tag = 'span',
  className,
}: BrandMarkProps) {
  const styles = SIZE_CLASSES[size]

  return (
    <Tag
      className={cn(
        'inline-flex items-baseline whitespace-nowrap select-none',
        styles.root,
        className,
      )}
    >
      <span className="font-extrabold tracking-[-0.045em] text-foreground">
        Campus
      </span>
      <span
        className={cn(
          'brand-gradient ml-[0.14em] pr-[0.06em] font-serif-accent font-normal italic tracking-[-0.015em]',
          styles.serif,
        )}
      >
        Mall
      </span>
    </Tag>
  )
}

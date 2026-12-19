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
  { root: string; serif: string; dot: string }
> = {
  sm: {
    root: 'text-[17px] leading-none',
    serif: 'text-[1.18em]',
    dot: 'ml-[1px] size-[5px] translate-y-[-1px]',
  },
  md: {
    root: 'text-2xl leading-none',
    serif: 'text-[1.16em]',
    dot: 'ml-0.5 size-1.5 translate-y-[-1px]',
  },
  lg: {
    root: 'text-[2.6rem] leading-[1.02]',
    serif: 'text-[1.16em]',
    dot: 'ml-1 size-2.5 translate-y-[-2px]',
  },
  hero: {
    root: 'text-[3.1rem] leading-[1.02] sm:text-[4.25rem]',
    serif: 'text-[1.14em]',
    dot: 'ml-1.5 size-3 translate-y-[-3px] sm:size-3.5',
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
      <span
        aria-hidden="true"
        className={cn(
          'inline-block shrink-0 rounded-full bg-citrus shadow-[0_0_10px_rgba(230,122,46,0.4)]',
          styles.dot,
        )}
      />
    </Tag>
  )
}

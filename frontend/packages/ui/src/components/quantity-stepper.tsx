import { cn } from '@campus-mall/shared'
import { Minus, Plus } from 'lucide-react'

export interface QuantityStepperProps {
  value: number
  min?: number
  max: number
  disabled?: boolean
  size?: 'sm' | 'md'
  ariaLabel?: string
  onChange: (next: number) => void
  className?: string
}

export function QuantityStepper({
  value,
  min = 1,
  max,
  disabled = false,
  size = 'md',
  ariaLabel = '购买数量',
  onChange,
  className,
}: QuantityStepperProps) {
  const canDecrease = !disabled && value > min
  const canIncrease = !disabled && value < max
  const isSmall = size === 'sm'

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center rounded-full border border-input/80 bg-white/85 shadow-2xs',
        isSmall ? 'h-8 p-0.5' : 'h-10 p-1',
        disabled && 'opacity-55',
        className,
      )}
    >
      <button
        type="button"
        disabled={!canDecrease}
        aria-label="减少数量"
        onClick={() => onChange(Math.max(min, value - 1))}
        className={cn(
          'flex items-center justify-center rounded-full text-foreground transition hover:bg-primary/10 hover:text-primary disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-foreground',
          isSmall ? 'size-6.5' : 'size-8',
        )}
      >
        <Minus className={isSmall ? 'size-3' : 'size-3.5'} />
      </button>

      <span
        aria-live="polite"
        className={cn(
          'font-mono-num select-none text-center font-semibold text-foreground',
          isSmall ? 'min-w-7 px-1 text-xs' : 'min-w-9 px-1.5 text-sm',
        )}
      >
        {value}
      </span>

      <button
        type="button"
        disabled={!canIncrease}
        aria-label="增加数量"
        onClick={() => onChange(Math.min(max, value + 1))}
        className={cn(
          'flex items-center justify-center rounded-full text-foreground transition hover:bg-primary/10 hover:text-primary disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-foreground',
          isSmall ? 'size-6.5' : 'size-8',
        )}
      >
        <Plus className={isSmall ? 'size-3' : 'size-3.5'} />
      </button>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { cn } from '@campus-mall/shared'
import { Clock } from 'lucide-react'
import { Button } from './button'
import { Popover, PopoverContent, PopoverTrigger } from './popover'

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))

export interface TimePickerProps {
  id?: string
  value: string
  placeholder?: string
  ariaLabel?: string
  fallbackHour?: string
  className?: string
  onChange: (value: string) => void
}

function splitTime(value: string): { hour: string; minute: string } | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value)
  if (!match) return null
  return { hour: match[1], minute: match[2] }
}

/**
 * 基于 shadcn Popover 的双列「小时 | 分钟」滚动时间选择器
 */
export function TimePicker({
  id,
  value,
  placeholder = '选择时间',
  ariaLabel,
  fallbackHour = '08',
  className,
  onChange,
}: TimePickerProps) {
  const [open, setOpen] = useState(false)
  const hourListRef = useRef<HTMLDivElement | null>(null)
  const minuteListRef = useRef<HTMLDivElement | null>(null)
  const parsed = splitTime(value)
  const currentHour = parsed?.hour ?? ''
  const currentMinute = parsed?.minute ?? ''

  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      hourListRef.current
        ?.querySelector<HTMLButtonElement>('[data-selected="true"]')
        ?.scrollIntoView({ block: 'center' })
      minuteListRef.current
        ?.querySelector<HTMLButtonElement>('[data-selected="true"]')
        ?.scrollIntoView({ block: 'center' })
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  const selectHour = (hour: string) => {
    onChange(`${hour}:${currentMinute || '00'}`)
  }

  const selectMinute = (minute: string) => {
    onChange(`${currentHour || fallbackHour}:${minute}`)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          aria-label={ariaLabel}
          className={cn(
            'font-mono-num flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-input bg-white px-3 text-sm shadow-xs transition-[color,box-shadow] outline-none hover:bg-slate-50/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
            parsed ? 'text-foreground' : 'text-muted-foreground',
            className,
          )}
        >
          <span className="truncate">{parsed ? value : placeholder}</span>
          <Clock className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-40 overflow-hidden rounded-xl border border-border/80 bg-white p-0 shadow-md"
      >
        <div className="grid grid-cols-2 border-b border-border/70 text-center text-[11px] font-medium text-muted-foreground">
          <span className="border-r border-border/70 py-1.5">时</span>
          <span className="py-1.5">分</span>
        </div>
        <div className="grid grid-cols-2">
          <div
            ref={hourListRef}
            className="h-52 space-y-0.5 overflow-y-auto border-r border-border/70 p-1"
          >
            {HOURS.map((hour) => {
              const selected = currentHour === hour
              return (
                <button
                  key={hour}
                  type="button"
                  data-selected={selected ? 'true' : undefined}
                  onClick={() => selectHour(hour)}
                  className={cn(
                    'font-mono-num flex h-7 w-full items-center justify-center rounded-md text-xs transition-colors',
                    selected
                      ? 'bg-primary font-medium text-primary-foreground'
                      : 'text-foreground hover:bg-accent hover:text-accent-foreground',
                  )}
                >
                  {hour}
                </button>
              )
            })}
          </div>
          <div
            ref={minuteListRef}
            className="h-52 space-y-0.5 overflow-y-auto p-1"
          >
            {MINUTES.map((minute) => {
              const selected = currentMinute === minute
              return (
                <button
                  key={minute}
                  type="button"
                  data-selected={selected ? 'true' : undefined}
                  onClick={() => selectMinute(minute)}
                  className={cn(
                    'font-mono-num flex h-7 w-full items-center justify-center rounded-md text-xs transition-colors',
                    selected
                      ? 'bg-primary font-medium text-primary-foreground'
                      : 'text-foreground hover:bg-accent hover:text-accent-foreground',
                  )}
                >
                  {minute}
                </button>
              )
            })}
          </div>
        </div>
        <div className="flex justify-end border-t border-border/70 px-2 py-1.5">
          <Button
            type="button"
            size="sm"
            onClick={() => setOpen(false)}
            className="h-7 rounded-lg px-3 text-xs"
          >
            确定
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

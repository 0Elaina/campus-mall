import { useState } from 'react'
import { Button } from '@campus-mall/ui/components/button'
import { Input } from '@campus-mall/ui/components/input'
import { Clock, Type, X } from 'lucide-react'

const TIME_RANGE_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/

function parseTimeRange(value: string): { start: string; end: string } | null {
  const match = TIME_RANGE_PATTERN.exec(value.trim())
  if (!match) {
    return null
  }
  return {
    start: `${match[1]}:${match[2]}`,
    end: `${match[3]}:${match[4]}`,
  }
}

export interface BusinessHoursFieldProps {
  id?: string
  value: string
  maxLength: number
  onChange: (value: string) => void
}

/**
 * 店铺营业时间复合输入（默认双时间选择器，兼容自定义文案）
 */
export function BusinessHoursField({
  id = 'store-hours',
  value,
  maxLength,
  onChange,
}: BusinessHoursFieldProps) {
  const parsed = parseTimeRange(value)
  const isCustomValue = value.trim().length > 0 && parsed === null
  const [customMode, setCustomMode] = useState(isCustomValue)
  const showCustom = customMode || isCustomValue

  const handleTimeChange = (part: 'start' | 'end', nextTime: string) => {
    const current = parsed ?? { start: '08:00', end: '23:00' }
    const start = part === 'start' ? nextTime : current.start
    const end = part === 'end' ? nextTime : current.end
    if (!start && !end) {
      onChange('')
      return
    }
    onChange(`${start || '00:00'}-${end || '23:59'}`)
  }

  return (
    <div className="space-y-1.5">
      {showCustom ? (
        <div className="flex items-center gap-2">
          <Input
            id={id}
            value={value}
            maxLength={maxLength}
            placeholder="例如：工作日 08:00-22:00 / 周末 09:00-23:00"
            className="rounded-xl bg-white"
            onChange={(e) => onChange(e.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setCustomMode(false)
              if (value.trim() && !parseTimeRange(value)) {
                onChange('08:00-23:00')
              }
            }}
            className="h-9 shrink-0 rounded-xl bg-white px-2.5 text-xs"
          >
            <Clock className="size-3.5" />
            时间选择
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id={id}
            type="time"
            aria-label="开始营业时间"
            value={parsed?.start ?? ''}
            className="font-mono-num min-w-[116px] flex-1 rounded-xl bg-white"
            onChange={(e) => handleTimeChange('start', e.target.value)}
          />
          <span className="text-xs text-muted-foreground">至</span>
          <Input
            type="time"
            aria-label="结束营业时间"
            value={parsed?.end ?? ''}
            className="font-mono-num min-w-[116px] flex-1 rounded-xl bg-white"
            onChange={(e) => handleTimeChange('end', e.target.value)}
          />
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="清空营业时间"
              title="清空"
              onClick={() => onChange('')}
              className="shrink-0 rounded-full text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCustomMode(true)}
            className="h-9 shrink-0 rounded-xl bg-white px-2.5 text-xs"
          >
            <Type className="size-3.5" />
            自定义文案
          </Button>
        </div>
      )}
    </div>
  )
}

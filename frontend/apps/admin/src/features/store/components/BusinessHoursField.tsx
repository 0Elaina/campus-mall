import { useState } from 'react'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import { TimePicker } from '@campus-mall/ui/components/time-picker'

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
 * 店铺营业时间输入：标签行右侧放置操作链接，输入行使用双列时间选择器或自定义文本框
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
    onChange(`${start}-${end}`)
  }

  return (
    <div className="space-y-1.5">
      <div className="flex h-5 items-center justify-between gap-2">
        <Label htmlFor={id}>营业时间</Label>
        <div className="flex items-center gap-3 text-xs">
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="text-muted-foreground transition-colors hover:text-destructive"
            >
              清空
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (showCustom) {
                setCustomMode(false)
                if (value.trim() && !parseTimeRange(value)) {
                  onChange('08:00-23:00')
                }
              } else {
                setCustomMode(true)
              }
            }}
            className="text-primary transition-colors hover:text-primary/80"
          >
            {showCustom ? '时间选择' : '自定义文案'}
          </button>
        </div>
      </div>

      {showCustom ? (
        <Input
          id={id}
          value={value}
          maxLength={maxLength}
          placeholder="例如：工作日 08:00-22:00 / 周末 09:00-23:00"
          className="rounded-xl bg-white"
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <div className="flex items-center gap-2">
          <TimePicker
            id={id}
            value={parsed?.start ?? ''}
            placeholder="开始时间"
            ariaLabel="开始营业时间"
            fallbackHour="08"
            className="flex-1"
            onChange={(next) => handleTimeChange('start', next)}
          />
          <span className="shrink-0 text-xs text-muted-foreground">至</span>
          <TimePicker
            value={parsed?.end ?? ''}
            placeholder="结束时间"
            ariaLabel="结束营业时间"
            fallbackHour="23"
            className="flex-1"
            onChange={(next) => handleTimeChange('end', next)}
          />
        </div>
      )}
    </div>
  )
}

import { useState } from 'react'
import { Input } from '@campus-mall/ui/components/input'
import { Label } from '@campus-mall/ui/components/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@campus-mall/ui/components/select'

const TIME_RANGE_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/

const BASE_TIME_OPTIONS: string[] = (() => {
  const options: string[] = []
  for (let hour = 0; hour < 24; hour += 1) {
    const hh = String(hour).padStart(2, '0')
    options.push(`${hh}:00`, `${hh}:30`)
  }
  options.push('23:59')
  return options
})()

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
 * 店铺营业时间输入：标签行右侧放置操作链接，输入行使用等高 shadcn Select 或文本框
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

  const optionSet = new Set(BASE_TIME_OPTIONS)
  if (parsed?.start) optionSet.add(parsed.start)
  if (parsed?.end) optionSet.add(parsed.end)
  const timeOptions = Array.from(optionSet).sort()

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
          <Select
            value={parsed?.start ?? ''}
            onValueChange={(next) => handleTimeChange('start', next)}
          >
            <SelectTrigger
              id={id}
              aria-label="开始营业时间"
              className="font-mono-num flex-1 rounded-xl bg-white"
            >
              <SelectValue placeholder="开始时间" />
            </SelectTrigger>
            <SelectContent className="max-h-64 rounded-xl bg-white">
              {timeOptions.map((slot) => (
                <SelectItem key={slot} value={slot} className="font-mono-num">
                  {slot}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <span className="shrink-0 text-xs text-muted-foreground">至</span>

          <Select
            value={parsed?.end ?? ''}
            onValueChange={(next) => handleTimeChange('end', next)}
          >
            <SelectTrigger
              aria-label="结束营业时间"
              className="font-mono-num flex-1 rounded-xl bg-white"
            >
              <SelectValue placeholder="结束时间" />
            </SelectTrigger>
            <SelectContent className="max-h-64 rounded-xl bg-white">
              {timeOptions.map((slot) => (
                <SelectItem key={slot} value={slot} className="font-mono-num">
                  {slot}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  )
}

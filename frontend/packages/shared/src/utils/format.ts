import dayjs from 'dayjs'
import timezone from 'dayjs/plugin/timezone'
import utc from 'dayjs/plugin/utc'

dayjs.extend(utc)
dayjs.extend(timezone)

const CAMPUS_TIMEZONE = 'Asia/Shanghai'

export function formatPrice(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  return `${sign}¥${(abs / 100).toFixed(2)}`
}

export function formatDateTime(value: string): string {
  const parsed = dayjs(value)
  if (!parsed.isValid()) {
    return ''
  }
  return parsed.tz(CAMPUS_TIMEZONE).format('YYYY-MM-DD HH:mm')
}

export function formatDate(value: string): string {
  const parsed = dayjs(value)
  if (!parsed.isValid()) {
    return ''
  }
  return parsed.tz(CAMPUS_TIMEZONE).format('YYYY-MM-DD')
}

export function resolveMediaUrl(path: string): string {
  const trimmed = path.trim()
  if (!trimmed) {
    return ''
  }
  if (/^(https?:)?\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed
  }
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`
}

export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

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

/** 将分转为表单可编辑的元字符串（两位小数，不含货币符号） */
export function formatCentsToYuanInput(cents: number): string {
  return (cents / 100).toFixed(2)
}

/** 字符串精确解析非负金额（最多两位小数）为整数分，避免浮点误差 */
export function parseYuanToCents(raw: string): number | null {
  const trimmed = raw.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null
  }
  const [yuanPart, fracPart = ''] = trimmed.split('.')
  const cents = Number(yuanPart) * 100 + Number(fracPart.padEnd(2, '0'))
  return Number.isSafeInteger(cents) ? cents : null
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

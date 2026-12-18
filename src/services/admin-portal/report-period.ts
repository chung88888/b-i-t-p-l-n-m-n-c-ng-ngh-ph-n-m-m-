import { z } from 'zod'

export const presets = {
  today: 'Hôm nay', '7d': '7 ngày qua', '30d': '30 ngày qua', month: 'Tháng này',
  lastMonth: 'Tháng trước', year: 'Năm nay', custom: 'Tùy chỉnh',
}
export const buckets = { day: 'Ngày', week: 'Tuần', month: 'Tháng', year: 'Năm' }
const dimension = z.string().trim().max(120).optional()
export const reportQuery = z.object({
  preset: z.enum(['today', '7d', '30d', 'month', 'lastMonth', 'year', 'custom']).default('30d'),
  bucket: z.enum(['day', 'week', 'month', 'year']).default('day'),
  from: z.iso.date().optional(), to: z.iso.date().optional(),
  category: dimension, grade: dimension, series: dimension,
}).superRefine(({ preset, from, to }, context) => {
  if (preset === 'custom' && (!from || !to || from > to || Date.parse(to) - Date.parse(from) > 366 * 5 * day)) {
    context.addIssue({ code: 'custom', message: 'Khoảng tùy chỉnh cần có ngày bắt đầu, ngày kết thúc và tối đa 5 năm.' })
  }
})
export type ReportFilters = z.infer<typeof reportQuery>

const day = 86_400_000
const offset = 7 * 3_600_000
const local = (date: Date) => new Date(date.getTime() + offset)
const vnDate = (year: number, month: number, date: number) => new Date(Date.UTC(year, month, date) - offset)
const shift = (date: Date, days: number) => new Date(date.getTime() + days * day)
export const dateLabel = (date: Date) => local(date).toISOString().slice(0, 10)

export function reportWindow(filters: ReportFilters, now = new Date()) {
  const date = local(now)
  const y = date.getUTCFullYear()
  const m = date.getUTCMonth()
  const today = vnDate(y, m, date.getUTCDate())
  let end = shift(today, 1)
  let start = today
  switch (filters.preset) {
    case '7d': start = shift(today, -6); break
    case '30d': start = shift(today, -29); break
    case 'month': start = vnDate(y, m, 1); break
    case 'lastMonth': start = vnDate(y, m - 1, 1); end = vnDate(y, m, 1); break
    case 'year': start = vnDate(y, 0, 1); break
    case 'custom':
      start = new Date(filters.from + 'T00:00:00+07:00')
      end = shift(new Date(filters.to + 'T00:00:00+07:00'), 1)
      break
  }
  const days = (end.getTime() - start.getTime()) / day
  let previousStart = shift(start, -days)
  let previousEnd = start
  if (filters.preset === 'month' || filters.preset === 'lastMonth' || filters.preset === 'year') {
    if (filters.preset === 'lastMonth') previousStart = vnDate(y, m - 2, 1)
    else {
      previousStart = filters.preset === 'month' ? vnDate(y, m - 1, 1) : vnDate(y - 1, 0, 1)
      previousEnd = new Date(Math.min(start.getTime(), shift(previousStart, days).getTime()))
    }
  }
  return { start, end, previousStart, previousEnd }
}

export function periodKey(date: Date, bucket: ReportFilters['bucket']) {
  const localDate = local(date)
  const dateKey = dateLabel(date)
  if (bucket === 'year') return dateKey.slice(0, 4)
  if (bucket === 'month') return dateKey.slice(0, 7)
  if (bucket === 'week') return dateLabel(shift(date, -((localDate.getUTCDay() + 6) % 7)))
  return dateKey
}

export function periodKeys(start: Date, end: Date, bucket: ReportFilters['bucket']) {
  const keys = new Set<string>()
  for (let date = start; date < end; date = shift(date, 1)) keys.add(periodKey(date, bucket))
  return [...keys]
}

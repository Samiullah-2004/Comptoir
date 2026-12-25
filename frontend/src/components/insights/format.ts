import type { SalesSummary } from '../../types'
import { formatPKR } from '../../lib/pricing'

export const RANGES = [
  { days: 1, label: 'Today' },
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
]

/** "today", "the last 7 days". */
export const rangeName = (days: number) => (days === 1 ? 'today' : `the last ${days} days`)

/** The server stops "before" at the same time of day, so a morning is compared with a morning. */
const beforeName = (days: number) => (days === 1 ? 'yesterday by this time' : `the ${days} days before`)

export const orderCount = (n: number) => `${n.toLocaleString('en-PK')} ${n === 1 ? 'order' : 'orders'}`

/** 0, 500, 5,000, then 10K, 1.5M: short enough for an axis on a phone. */
export function axisNumber(n: number, max: number) {
  if (max < 10_000) return n.toLocaleString('en-PK')
  if (max < 1_000_000) return `${+(n / 1000).toFixed(1)}${n ? 'K' : ''}`
  return `${+(n / 1_000_000).toFixed(1)}${n ? 'M' : ''}`
}

/** 0 → "12 am", 20 → "8 pm". */
export const hourName = (hour: number) => `${hour % 12 || 12} ${hour % 24 < 12 ? 'am' : 'pm'}`

// The server sends plain calendar dates on the restaurant's clock. UTC in, UTC out keeps them that way.
const dateFormat = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' })
  return (date: string) => format.format(new Date(`${date}T00:00:00Z`)).replace(',', '')
}
export const shortDay = dateFormat({ day: 'numeric', month: 'short' })
export const weekday = dateFormat({ weekday: 'short' })
export const longDay = dateFormat({ weekday: 'long', day: 'numeric', month: 'long' })
const dayMonth = dateFormat({ day: 'numeric', month: 'long' })
const dayOnly = dateFormat({ day: 'numeric' })

/** "18 to 24 December", "27 November to 3 December". */
const span = (from: string, to: string) => `${(from.slice(0, 7) === to.slice(0, 7) ? dayOnly : dayMonth)(from)} to ${dayMonth(to)}`

export interface Bar {
  key: string
  /** On the axis. */
  label: string
  /** In the tooltip and the table. */
  name: string
  sales: number
  orders: number
}

/** The quiet stretch of the night goes to the two ends, so a kitchen that closes at 1 am reads as one evening. */
export function openHours(byHour: SalesSummary['byHour']): Bar[] {
  const busy = byHour.filter((h) => h.orders > 0).map((h) => h.hour)
  if (busy.length === 0) return []
  let start = busy[0]
  let longest = -1
  busy.forEach((hour, i) => {
    const previous = busy.at(i - 1)!
    const gap = (hour - previous + 24) % 24 || 24
    if (gap > longest) {
      longest = gap
      start = hour
    }
  })
  // Never fewer than five hours, so one early order still sits in its evening.
  const closed = Math.min(longest - 1, 19)
  const first = start - Math.floor((longest - 1 - closed) / 2)
  return Array.from({ length: 24 - closed }, (_, i) => {
    const h = byHour[(first + i + 24) % 24]
    return { key: String(h.hour), label: hourName(h.hour), name: `${hourName(h.hour)} to ${hourName((h.hour + 1) % 24)}`, sales: h.sales, orders: h.orders }
  })
}

/** One bar per day, or per week once there are too many days to tell apart. */
export function salesBars(byDay: SalesSummary['byDay']): Bar[] {
  if (byDay.length <= 31) {
    return byDay.map((d, i) => ({
      ...d, key: d.date,
      label: byDay.length <= 7 ? weekday(d.date) : shortDay(d.date),
      name: i === byDay.length - 1 ? 'Today so far' : longDay(d.date),
    }))
  }
  const weeks: Bar[] = []
  for (let end = byDay.length; end > 0; end -= 7) {
    const week = byDay.slice(Math.max(0, end - 7), end)
    weeks.unshift({
      key: week[0].date,
      label: shortDay(week[0].date),
      name: span(week[0].date, week.at(-1)!.date),
      sales: week.reduce((n, d) => n + d.sales, 0),
      orders: week.reduce((n, d) => n + d.orders, 0),
    })
  }
  return weeks
}

export interface Comparison {
  text: string
  direction?: 'up' | 'down'
  good?: boolean
}

/** Says how a figure moved, in words, without percentages of nothing. */
export function compare(now: number, before: number, days: number, format: (n: number) => string): Comparison {
  const period = beforeName(days)
  if (before === 0) return { text: now === 0 ? `None ${days === 1 ? '' : 'in '}${period} either` : `Nothing to compare with yet. There were no orders ${days === 1 ? '' : 'in '}${period}.` }
  if (now === 0) return { text: `Down from ${format(before)} ${days === 1 ? '' : 'in '}${period}`, direction: 'down', good: false }
  const change = (now - before) / before
  if (Math.abs(change) < 0.02) return { text: `About the same as ${period}` }
  // Past triple, a percentage says less than the figure it grew from.
  if (change >= 2) return { text: `Up from ${format(before)} ${days === 1 ? '' : 'in '}${period}`, direction: 'up', good: true }
  const up = change > 0
  return { text: `${Math.round(Math.abs(change) * 100)}% ${up ? 'more' : 'less'} than ${period}`, direction: up ? 'up' : 'down', good: up }
}

export function comparePrep(now: number | null, before: number | null, days: number): Comparison {
  if (now === null) return { text: 'No finished orders to measure yet' }
  if (before === null) return { text: `No times ${days === 1 ? '' : 'in '}${beforeName(days)} to compare with` }
  const change = Math.round(now) - Math.round(before)
  if (change === 0) return { text: `About the same as ${beforeName(days)}` }
  const slower = change > 0
  return { text: `${Math.abs(change)} min ${slower ? 'slower' : 'quicker'} than ${beforeName(days)}`, direction: slower ? 'up' : 'down', good: !slower }
}

export const money = formatPKR

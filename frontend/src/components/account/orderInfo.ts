import type { Order } from '../../types'

const DAY = 24 * 60 * 60 * 1000

/** Card order that never got paid, so the kitchen has not seen it. */
export function isUnpaid(order: Order) {
  return order.placedAt === null && order.status === 'PENDING'
}

/** Still worth following. A payment left for more than a day is history, though it can still be opened. */
export function isActive(order: Order) {
  if (isUnpaid(order)) return Date.now() - new Date(order.createdAt).getTime() < DAY
  return order.status === 'PENDING' || order.status === 'PREPARING' || order.status === 'READY'
}

/** The no-break space keeps a quantity on the same line as its dish. */
export function itemSummary(order: Order) {
  return order.items.map((i) => `${i.quantity}\u00a0${i.menuItem.name}`).join(', ')
}

const time = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })
const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'long' })
const dayWithYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

/** "Today, 8:40 pm", "Yesterday, 1:05 pm", "Thu 18 December, 8:40 pm". */
export function formatWhen(iso: string) {
  const date = new Date(iso)
  const now = new Date()
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const daysAgo = Math.round((midnight(now) - midnight(date)) / DAY)
  const label = daysAgo === 0 ? 'Today'
    : daysAgo === 1 ? 'Yesterday'
      : date.getFullYear() === now.getFullYear() ? day.format(date).replace(',', '') : dayWithYear.format(date)
  return `${label}, ${time.format(date).replace(' ', '\u00a0')}`
}

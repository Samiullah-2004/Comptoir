import type { Order, OrderStatus } from '../../../types'

/** Minutes since the order was placed. */
export const WARN_AFTER = 10
export const LATE_AFTER = 20
/** New orders ring again once they have waited this long. */
export const RING_AFTER = 1
export const RING_EVERY_MS = 30_000

export type BoardStatus = 'PENDING' | 'PREPARING' | 'READY'

export const COLUMNS: { status: BoardStatus; title: string; empty: string }[] = [
  { status: 'PENDING', title: 'New', empty: 'No new orders. They show up here the moment a customer orders.' },
  { status: 'PREPARING', title: 'Preparing', empty: 'Nothing is being made. Start an order from New and it moves here.' },
  { status: 'READY', title: 'Ready', empty: 'Nothing is waiting to go out.' },
]

const NEXT: Record<BoardStatus, OrderStatus> = { PENDING: 'PREPARING', PREPARING: 'READY', READY: 'COMPLETED' }
const PREVIOUS: Partial<Record<OrderStatus, BoardStatus>> = {
  PREPARING: 'PENDING', READY: 'PREPARING', COMPLETED: 'READY', CANCELLED: 'PENDING',
}

export const isOpen = (status: OrderStatus): status is BoardStatus => status in NEXT
export const nextStatus = (order: Order) => (isOpen(order.status) ? NEXT[order.status] : null)
/** Where the server lets an order go back to. A cancelled order always returns to New. */
export const previousStatus = (status: OrderStatus) => PREVIOUS[status] ?? null
export const columnTitle = (status: OrderStatus) => COLUMNS.find((c) => c.status === status)?.title ?? ''

export const owesCash = (order: Order) => order.paymentMethod === 'CASH' && order.paymentStatus === 'UNPAID' && order.status !== 'CANCELLED'

export function nextLabel(order: Order) {
  const pickup = order.fulfilment === 'PICKUP'
  if (order.status === 'PENDING') return 'Start preparing'
  if (order.status === 'PREPARING') return pickup ? 'Mark ready' : 'Hand to rider'
  return pickup ? 'Mark collected' : 'Mark delivered'
}

export function movedMessage(order: Order, to: OrderStatus) {
  const name = `Order ${order.orderNumber}`
  const pickup = order.fulfilment === 'PICKUP'
  switch (to) {
    case 'PENDING': return `${name} is new again`
    case 'PREPARING': return `${name} is being prepared`
    case 'READY': return pickup ? `${name} is ready to collect` : `${name} is with the rider`
    case 'COMPLETED': return `${name} is ${pickup ? 'collected' : 'delivered'}${owesCash(order) ? ' and paid in cash' : ''}`
    case 'CANCELLED': return `${name} is cancelled`
  }
}

import { discFor } from '../../lib/image'
import { formatPKR } from '../../lib/pricing'
import { brand, heroDishes } from '../../config/brand'
import type { Order, OrderStatus } from '../../types'

export const STEPS = ['PENDING', 'PREPARING', 'READY', 'COMPLETED'] as const satisfies OrderStatus[]

/** Quarters of the pizza that are done: 0 until the kitchen has the order, 4 once it is handed over. */
export function stageOf(order: Order) {
  if (!order.placedAt || order.status === 'CANCELLED') return 0
  return STEPS.findIndex((s) => s === order.status) + 1
}

export const isFinished = (order: Order) => order.status === 'COMPLETED' || order.status === 'CANCELLED'
export const isUnpaidCard = (order: Order) => !order.placedAt && order.status === 'PENDING'
/** Mirrors cancelMyOrder in backend/src/services/orders.js. */
export const canCancel = (order: Order) => order.status === 'PENDING' && order.paymentStatus === 'UNPAID'

/** Never split over two lines in the middle of a sentence. */
const PHONE = brand.phone.display.replaceAll(' ', '\u00a0')

const clock = new Intl.DateTimeFormat('en-PK', { hour: 'numeric', minute: '2-digit' })
const dayAndClock = new Intl.DateTimeFormat('en-PK', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

const HALF_DAY = 12 * 60 * 60_000
/** Close enough that the time alone is clear, also across midnight: the kitchen is open past it. */
const isNear = (date: Date) => Math.abs(date.getTime() - Date.now()) < HALF_DAY || date.toDateString() === new Date().toDateString()

/** Just the time, with the date once it is an older order. */
export function formatWhen(iso: string | number) {
  const date = new Date(iso)
  return (isNear(date) ? clock : dayAndClock).format(date).replace(/ (?=[ap]m)/i, '\u00a0')
}

/** When the order last entered a step. The kitchen can undo, so later steps may have old entries. */
export function stepTime(order: Order, step: OrderStatus) {
  if (step === 'PENDING') return order.placedAt
  return order.statusHistory.findLast((h) => h.status === step)?.changedAt ?? null
}

/** The first pizza in the order, or one from the menu if they ordered something else. */
export function dialPizza(order: Order) {
  const own = order.items.find((i) => discFor(i.menuItem.imageUrl))
  const image = own?.menuItem.imageUrl ?? heroDishes[order.orderNumber % heroDishes.length].image
  const stage = heroDishes.find((d) => (own ? d.name === own.menuItem.name : d.image === image))?.stage ?? 'var(--color-stage)'
  return { image, stage }
}

export interface Eta { from: number; to: number }

export function etaOf(order: Order, minMinutes: number, maxMinutes: number): Eta | null {
  if (!order.placedAt || (order.status !== 'PENDING' && order.status !== 'PREPARING')) return null
  const placed = new Date(order.placedAt).getTime()
  return { from: placed + minMinutes * 60_000, to: placed + maxMinutes * 60_000 }
}

/** One plain sentence about now, and one about what comes next. */
export function describe(order: Order, eta: Eta | null, now: number): { title: string; detail: string } {
  const pickup = order.fulfilment === 'PICKUP'
  const cashDue = order.paymentMethod === 'CASH' && order.paymentStatus === 'UNPAID'

  if (order.status === 'CANCELLED') {
    const paid = order.paymentStatus === 'PAID'
    return {
      title: 'This order was cancelled',
      detail: paid ? `You already paid ${formatPKR(order.total)}. Call us on ${PHONE} about your refund.` : 'You have not been charged.',
    }
  }
  if (!order.placedAt) {
    return { title: 'Not paid yet', detail: 'The kitchen has not started. Pay now, or switch to cash, and we will get going.' }
  }
  if (order.status === 'READY') {
    return pickup
      ? { title: 'Your order is ready to collect', detail: `Come to the counter and say order ${order.orderNumber}.${cashDue ? ` It is ${formatPKR(order.total)} in cash.` : ''}` }
      : { title: 'Your food is on its way', detail: cashDue ? `Please have ${formatPKR(order.total)} in cash ready for the rider.` : 'Keep your phone close in case the rider calls.' }
  }
  if (order.status === 'COMPLETED') {
    const at = stepTime(order, 'COMPLETED')
    return {
      title: pickup ? 'Collected. Enjoy your food' : 'Delivered. Enjoy your food',
      detail: at ? `${pickup ? 'Picked up' : 'Handed over'} ${isNear(new Date(at)) ? 'at' : 'on'} ${formatWhen(at)}.` : '',
    }
  }
  const title = order.status === 'PREPARING' ? 'Your food is being prepared' : 'We have your order'
  if (!eta) return { title, detail: '' }
  if (now > eta.to) return { title, detail: `This is taking longer than usual. Call us on ${PHONE} if you want an update.` }
  const received = order.status === 'PENDING' && order.paymentMethod === 'CARD' ? 'Payment received. ' : ''
  return { title, detail: `${received}It should ${pickup ? 'be ready' : 'arrive'} between ${formatWhen(eta.from)} and ${formatWhen(eta.to)}.` }
}

export function paymentLine(order: Order) {
  const { paymentMethod, paymentStatus, status, paidAt, total } = order
  if (paymentStatus === 'PAID') {
    const when = paidAt ? `, ${formatWhen(paidAt)}` : ''
    return paymentMethod === 'CARD' ? `Paid by card${when}` : `Paid in cash${when}`
  }
  if (status === 'CANCELLED') return 'Nothing to pay'
  if (paymentMethod === 'CARD') return `${formatPKR(total)} by card, not paid yet`
  return `${formatPKR(total)} in cash ${order.fulfilment === 'PICKUP' ? 'when you collect' : 'when it arrives'}`
}

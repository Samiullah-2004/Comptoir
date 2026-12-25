import { lineIdFor } from '../../lib/cartLine'
import type { Order, Fulfilment, PaymentMethod } from '../../types'
import { cartFingerprint } from './pendingOrder'

const KEY = 'checkout-attempt'
let memory: string | null = null

/**
 * One key per order the customer means to place. If the answer gets lost on the
 * way, the retry carries the same key and the server returns the order it
 * already made. So it is only dropped once we have had an answer.
 */
export function attemptKey() {
  try { memory ??= sessionStorage.getItem(KEY) } catch { /* storage blocked */ }
  // Not randomUUID: that is missing when the site is opened over plain http.
  memory ??= Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  try { sessionStorage.setItem(KEY, memory) } catch { /* lasts until the page is closed */ }
  return memory
}

export function finishAttempt() {
  memory = null
  try { sessionStorage.removeItem(KEY) } catch { /* nothing was stored */ }
}

interface Sent {
  lines: { menuItemId: string; quantity: number; note: string }[]
  fulfilment: Fulfilment
  payment: PaymentMethod
}

export const orderedLines = (order: Order) => order.items.map((i) => {
  const note = i.note ?? ''
  return { menuItemId: i.menuItem.id, quantity: i.quantity, note, lineId: lineIdFor(i.menuItem.id, note) }
})

/** False when an earlier attempt had gone through and the customer changed something before trying again. */
export function isWhatWasSent(order: Order, { lines, fulfilment, payment }: Sent) {
  return order.fulfilment === fulfilment && order.paymentMethod === payment && cartFingerprint(orderedLines(order)) === cartFingerprint(lines)
}

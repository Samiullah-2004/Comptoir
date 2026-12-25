import type { CartLine } from '../../context/CartContext'
import { PENDING_KEY } from '../../lib/storageKeys'

/**
 * The last card order that was sent to Stripe from this browser. Checkout passes
 * its token along so a second attempt replaces the first, and the tracking page
 * uses the cart fingerprint to empty the cart only once that same cart is paid.
 */
interface PendingOrder { token: string; cart: string }

type Line = Pick<CartLine, 'menuItemId' | 'quantity' | 'note'>

const KEY = PENDING_KEY

export function cartFingerprint(lines: Line[]) {
  return lines.map((l) => `${l.menuItemId}|${l.note.trim().toLowerCase()}|${l.quantity}`).sort().join(';')
}

export function rememberPendingOrder(token: string, lines: Line[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ token, cart: cartFingerprint(lines) } satisfies PendingOrder))
  } catch {
    // Storage blocked: a retry then simply makes a new order.
  }
}

export function readPendingOrder(): PendingOrder | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<PendingOrder> | null
    return typeof saved?.token === 'string' ? { token: saved.token, cart: String(saved.cart ?? '') } : null
  } catch {
    return null
  }
}

export function forgetPendingOrder() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing was stored in the first place.
  }
}

// Mirrors backend/src/utils/pricing.js. The server always recalculates; these
// only keep the cart honest before the order is placed.
export const DELIVERY_FEE = 150
export const TAX_RATE = 0.05
export const MAX_QUANTITY_PER_ITEM = 50

export function calculateTotals(subtotal: number, fulfilment: 'DELIVERY' | 'PICKUP' = 'DELIVERY') {
  const deliveryFee = fulfilment === 'PICKUP' ? 0 : DELIVERY_FEE
  const tax = Math.round(subtotal * TAX_RATE)
  return { subtotal, deliveryFee, tax, total: subtotal + deliveryFee + tax }
}

export function formatPKR(amount: number) {
  return `Rs. ${Math.round(amount).toLocaleString('en-PK')}`
}

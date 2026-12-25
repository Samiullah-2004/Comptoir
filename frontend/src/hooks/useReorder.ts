import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import type { Order } from '../types'

/** Puts a past order back in the cart, skipping (and naming) anything sold out. */
export function useReorder() {
  const { addItem, setDrawerOpen } = useCart()
  const { toast } = useToast()
  return (order: Order) => {
    const available = order.items.filter((i) => i.menuItem.available)
    const missing = order.items.filter((i) => !i.menuItem.available).map((i) => i.menuItem.name)
    if (available.length === 0) {
      toast('Everything in that order is sold out today', { tone: 'info' })
      return
    }
    for (const { menuItem, quantity, note } of available) {
      addItem({ menuItemId: menuItem.id, name: menuItem.name, price: menuItem.price, imageUrl: menuItem.imageUrl, note: note ?? '' }, quantity)
    }
    setDrawerOpen(true)
    if (missing.length) toast(`Added what we have. Sold out today: ${missing.join(', ')}`, { tone: 'info', duration: 6000 })
  }
}

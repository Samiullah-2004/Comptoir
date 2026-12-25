import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { lineIdFor } from '../lib/cartLine'
import { MAX_QUANTITY_PER_ITEM } from '../lib/pricing'
import { CART_KEY } from '../lib/storageKeys'
import type { Category } from '../types'

export interface CartLine {
  /** Dish plus note: the same dish with a different note is its own line. */
  lineId: string
  menuItemId: string
  name: string
  price: number
  quantity: number
  imageUrl: string | null
  note: string
}

export type NewLine = Pick<CartLine, 'menuItemId' | 'name' | 'price' | 'imageUrl'> & { note?: string }

interface CartContextType {
  items: CartLine[]
  /** Quantity in the cart per dish, across notes. */
  quantityByDish: Record<string, number>
  total: number
  count: number
  addItem: (item: NewLine, quantity?: number) => void
  updateQuantity: (lineId: string, quantity: number) => void
  removeItem: (lineId: string) => void
  /** Put a removed line back (used by Undo). */
  restoreLine: (line: CartLine) => void
  clearCart: () => void
  replaceCart: (lines: CartLine[]) => void
  /** Takes out what was just ordered, and leaves anything added since. */
  removeOrdered: (lines: Pick<CartLine, 'lineId' | 'quantity'>[]) => void
  /** Bring saved names, prices and photos in line with the live menu. */
  syncWithMenu: (categories: Category[]) => void
  drawerOpen: boolean
  setDrawerOpen: (open: boolean) => void
}

const CartContext = createContext<CartContextType | null>(null)

const clamp = (q: number) => Math.min(MAX_QUANTITY_PER_ITEM, q)

/** The limit counts a dish across its notes, so leave room for its other lines. */
function withQuantity(items: CartLine[], lineId: string, quantity: number) {
  const dish = items.find((i) => i.lineId === lineId)?.menuItemId
  const others = items.reduce((n, i) => (i.menuItemId === dish && i.lineId !== lineId ? n + i.quantity : n), 0)
  const allowed = Math.min(quantity, MAX_QUANTITY_PER_ITEM - others)
  return allowed <= 0
    ? items.filter((i) => i.lineId !== lineId)
    : items.map((i) => (i.lineId === lineId ? { ...i, quantity: allowed } : i))
}

function loadCart(): CartLine[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(CART_KEY) ?? '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.flatMap((raw: Partial<CartLine>) => {
      if (typeof raw?.menuItemId !== 'string' || typeof raw.price !== 'number' || !Number.isInteger(raw.quantity) || raw.quantity! < 1) return []
      const note = typeof raw.note === 'string' ? raw.note : ''
      return [{
        lineId: lineIdFor(raw.menuItemId, note), menuItemId: raw.menuItemId, name: String(raw.name ?? ''),
        price: raw.price, quantity: clamp(raw.quantity!), imageUrl: raw.imageUrl ?? null, note,
      }]
    })
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartLine[]>(loadCart)
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items))
    } catch {
      // Storage can be full or blocked. The cart still works for this visit.
    }
  }, [items])

  // Another tab changed the cart, or logging out emptied it.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === CART_KEY || e.key === null) setItems(loadCart()) }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const addItem = useCallback((item: NewLine, quantity = 1) => {
    const note = item.note?.trim() ?? ''
    const lineId = lineIdFor(item.menuItemId, note)
    setItems((prev) => {
      const now = prev.find((i) => i.lineId === lineId)
      return withQuantity(now ? prev : [...prev, { ...item, note, lineId, quantity }], lineId, (now?.quantity ?? 0) + quantity)
    })
  }, [])

  const updateQuantity = useCallback((lineId: string, quantity: number) => {
    setItems((prev) => withQuantity(prev, lineId, quantity))
  }, [])

  const removeItem = useCallback((lineId: string) => {
    setItems((prev) => prev.filter((i) => i.lineId !== lineId))
  }, [])

  const restoreLine = useCallback((line: CartLine) => {
    setItems((prev) => (prev.some((i) => i.lineId === line.lineId) ? prev : withQuantity([...prev, line], line.lineId, line.quantity)))
  }, [])

  const clearCart = useCallback(() => setItems((prev) => (prev.length === 0 ? prev : [])), [])
  const replaceCart = useCallback((lines: CartLine[]) => setItems(lines), [])

  const removeOrdered = useCallback((lines: Pick<CartLine, 'lineId' | 'quantity'>[]) => {
    setItems((prev) => lines.reduce((left, line) => {
      const now = left.find((i) => i.lineId === line.lineId)
      return now ? withQuantity(left, line.lineId, now.quantity - line.quantity) : left
    }, prev))
  }, [])

  const syncWithMenu = useCallback((categories: Category[]) => {
    const live = new Map(categories.flatMap((c) => c.menuItems.map((m) => [m.id, m] as const)))
    setItems((prev) => {
      const next = prev.map((line) => {
        const dish = live.get(line.menuItemId)
        return dish && (dish.price !== line.price || dish.name !== line.name || dish.imageUrl !== line.imageUrl)
          ? { ...line, price: dish.price, name: dish.name, imageUrl: dish.imageUrl }
          : line
      })
      return next.some((line, i) => line !== prev[i]) ? next : prev
    })
  }, [])

  const value = useMemo<CartContextType>(() => {
    const quantityByDish: Record<string, number> = {}
    let total = 0
    let count = 0
    for (const i of items) {
      quantityByDish[i.menuItemId] = (quantityByDish[i.menuItemId] ?? 0) + i.quantity
      total += i.price * i.quantity
      count += i.quantity
    }
    return {
      items, quantityByDish, total, count, addItem, updateQuantity, removeItem, restoreLine,
      clearCart, replaceCart, removeOrdered, syncWithMenu, drawerOpen, setDrawerOpen,
    }
  }, [items, drawerOpen, addItem, updateQuantity, removeItem, restoreLine, clearCart, replaceCart, removeOrdered, syncWithMenu])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}

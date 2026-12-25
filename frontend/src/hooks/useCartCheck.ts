import { useEffect, useEffectEvent, useState } from 'react'
import { useCart, type CartLine } from '../context/CartContext'
import type { Category } from '../types'

export interface PriceChange { id: string; name: string; from: number; to: number }

const NO_CHANGES: PriceChange[] = []

/** Compares the cart with the live menu, brings its prices up to date and says what was different. */
export function useCartCheck(menu: Category[] | undefined) {
  const { items, syncWithMenu } = useCart()
  const [checked, setChecked] = useState<Category[]>()
  const [priceChanges, setPriceChanges] = useState(NO_CHANGES)

  const dishFor = (line: CartLine) => {
    for (const category of menu ?? []) {
      const dish = category.menuItems.find((m) => m.id === line.menuItemId)
      if (dish) return dish
    }
  }

  // Note the differences first, while the cart still has the old prices.
  if (menu !== checked) {
    setChecked(menu)
    const changed = new Map<string, PriceChange>()
    for (const line of items) {
      const dish = dishFor(line)
      if (dish?.available && dish.price !== line.price) changed.set(dish.id, { id: dish.id, name: dish.name, from: line.price, to: dish.price })
    }
    if (!menu) setPriceChanges(NO_CHANGES)
    else if (changed.size) setPriceChanges([...changed.values()])
  }

  const sync = useEffectEvent(syncWithMenu)
  useEffect(() => { if (menu) sync(menu) }, [menu])

  return { priceChanges, soldOut: menu ? items.filter((line) => !dishFor(line)?.available) : [] }
}

import type { MenuItem } from '../../../types'
import type { DishValues } from './useDishActions'

// Mirrors backend/src/graphql/resolvers/menu.js.
export const NAME_LIMIT = 80
export const DESCRIPTION_LIMIT = 300
const MAX_PRICE = 1_000_000

export interface DishDraft {
  name: string
  price: string
  categoryId: string
  description: string
  spiceLevel: number
  vegetarian: boolean
  featured: boolean
}

export type DraftErrors = Partial<Record<'name' | 'price' | 'categoryId', string>>

export function draftFrom(dish: MenuItem | null, categoryId: string): DishDraft {
  return {
    name: dish?.name ?? '', price: dish ? String(dish.price) : '', categoryId, description: dish?.description ?? '',
    spiceLevel: dish?.spiceLevel ?? 0, vegetarian: dish?.vegetarian ?? false, featured: dish?.featured ?? false,
  }
}

/** Accepts 1450, and 1,450 or 1,45,000 the way people write them. NaN for anything else. */
export function parsePrice(text: string) {
  const price = text.trim()
  return /^(\d+|\d{1,3}(,\d{2,3})*,\d{3})$/.test(price) ? Number(price.replaceAll(',', '')) : NaN
}

/** An older dish may cost 99.5. That stays as it is until someone types another price. */
export const priceOf = (draft: DishDraft, dish: MenuItem | null) => (dish && draft.price === String(dish.price) ? dish.price : parsePrice(draft.price))

export function valuesFrom(draft: DishDraft, dish: MenuItem | null, imageUrl: string | null): DishValues {
  return {
    name: draft.name.trim(), price: priceOf(draft, dish), categoryId: draft.categoryId, imageUrl,
    description: draft.description.trim() || null, spiceLevel: draft.spiceLevel, vegetarian: draft.vegetarian, featured: draft.featured,
  }
}

/** Only what this form changed. Sending the rest would undo what another device saved in the meantime. */
export function changedValues(before: DishValues, after: DishValues): Partial<DishValues> {
  return Object.fromEntries(Object.entries(after).filter(([key, value]) => value !== before[key as keyof DishValues]))
}

export function checkDraft(draft: DishDraft, dish: MenuItem | null): DraftErrors {
  const errors: DraftErrors = {}
  const price = priceOf(draft, dish)
  if (!draft.name.trim()) errors.name = 'Give the dish a name.'
  if (price !== dish?.price) {
    if (!Number.isInteger(price)) errors.price = 'Enter the price in whole rupees, like 1450.'
    else if (price <= 0) errors.price = 'The price must be more than zero.'
    else if (price > MAX_PRICE) errors.price = 'That price is too high.'
  }
  if (!draft.categoryId) errors.categoryId = 'Choose where it goes on the menu.'
  return errors
}

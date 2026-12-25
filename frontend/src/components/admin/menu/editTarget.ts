import type { MenuItem } from '../../../types'

export interface EditTarget {
  /** New for every opening, so a form never starts with leftovers. */
  key: string
  /** Null adds a dish. */
  dish: MenuItem | null
  categoryId: string
}

let opened = 0
export const editTarget = (dish: MenuItem | null, categoryId: string): EditTarget => ({ key: `edit-${++opened}`, dish, categoryId })

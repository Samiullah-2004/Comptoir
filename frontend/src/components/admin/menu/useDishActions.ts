import { useCallback, useState } from 'react'
import { useApolloClient, useMutation } from '@apollo/client/react'
import { useToast } from '../../../context/ToastContext'
import { CREATE_MENU_ITEM, DELETE_MENU_ITEM, UPDATE_MENU_ITEM } from '../../../graphql/mutations'
import { GET_CATEGORIES } from '../../../graphql/queries'
import type { MenuItem } from '../../../types'
import { problemFrom, staffError } from '../staffError'

export interface DishValues extends Omit<MenuItem, 'id' | 'available'> { categoryId: string }

/** Fetches the menu again. A failure here is not worth an alarm: the change itself was saved. */
export function useRefreshMenu() {
  const client = useApolloClient()
  return useCallback(() => client.refetchQueries({ include: [GET_CATEGORIES] }).catch(() => {}), [client])
}

/** One tap to sell out, one to bring it back. Rolls back by itself if the server refuses. */
export function useAvailability() {
  const [update] = useMutation<{ updateMenuItem: MenuItem }, { id: string; available: boolean }>(UPDATE_MENU_ITEM)
  const { toast } = useToast()
  return useCallback(async function set(dish: MenuItem, available: boolean) {
    try {
      await update({ variables: { id: dish.id, available }, optimisticResponse: { updateMenuItem: { ...dish, available } } })
      toast(available ? `${dish.name} is back on sale` : `${dish.name} is sold out`, {
        action: { label: 'Undo', onClick: () => { void set({ ...dish, available }, !available) } },
      })
    } catch (err) {
      toast(`${dish.name} was not changed. ${staffError(err)}`, { tone: 'error' })
    }
  }, [update, toast])
}

export function useDishEditing() {
  const [create] = useMutation<{ createMenuItem: MenuItem }, DishValues>(CREATE_MENU_ITEM)
  const [update] = useMutation<{ updateMenuItem: MenuItem }, Partial<DishValues> & { id: string }>(UPDATE_MENU_ITEM)
  const [destroy] = useMutation<{ deleteMenuItem: boolean }, { id: string }>(DELETE_MENU_ITEM)
  const refresh = useRefreshMenu()
  const [busy, setBusy] = useState(false)

  /** Resolves to what went wrong, or null. */
  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    try {
      await action()
      await refresh()
      return null
    } catch (err) {
      return problemFrom(err)
    } finally {
      setBusy(false)
    }
  }

  return {
    busy,
    add: (values: DishValues) => run(() => create({ variables: values })),
    save: (id: string, changes: Partial<DishValues>) => run(() => update({ variables: { id, ...changes } })),
    remove: (id: string) => run(() => destroy({ variables: { id } })),
  }
}

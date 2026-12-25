import { createContext, useContext } from 'react'
import type { Order } from '../../../types'
import type { useBoardOrders } from './useBoardOrders'
import type { useOrderAlerts } from './useOrderAlerts'

type StaffOrders = ReturnType<typeof useBoardOrders> & ReturnType<typeof useOrderAlerts> & {
  /** New orders nobody has started. */
  waiting: Order[]
}

export const StaffOrdersContext = createContext<StaffOrders | null>(null)

export function useStaffOrders() {
  const ctx = useContext(StaffOrdersContext)
  if (!ctx) throw new Error('useStaffOrders must be used within AdminLayout')
  return ctx
}

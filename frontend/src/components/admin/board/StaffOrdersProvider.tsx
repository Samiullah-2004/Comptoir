import { useMemo, type ReactNode } from 'react'
import { useMatch, useNavigate } from 'react-router-dom'
import { useToast } from '../../../context/ToastContext'
import type { Order } from '../../../types'
import { StaffOrdersContext } from './staffOrders'
import { useBoardOrders } from './useBoardOrders'
import { useOrderAlerts } from './useOrderAlerts'

function arrivalMessage(orders: Order[]) {
  const numbers = orders.map((o) => o.orderNumber)
  if (numbers.length > 2) return `${numbers.length} new orders`
  return `${numbers.length === 1 ? 'New order' : 'New orders'} ${numbers.join(' and ')}`
}

/** Watches the open orders on every staff page, so a new one is heard and seen wherever staff are. */
export default function StaffOrdersProvider({ children }: { children: ReactNode }) {
  const board = useBoardOrders()
  const { orders } = board
  const waiting = useMemo(() => orders?.filter((o) => o.status === 'PENDING') ?? [], [orders])
  const onBoard = !!useMatch('/admin')
  const navigate = useNavigate()
  const { toast } = useToast()

  const alerts = useOrderAlerts(orders, waiting, (arrived) => {
    // On the board the ticket itself appears.
    if (!onBoard) toast(arrivalMessage(arrived), { action: { label: 'See orders', onClick: () => navigate('/admin') } })
  })

  return <StaffOrdersContext value={{ ...board, ...alerts, waiting }}>{children}</StaffOrdersContext>
}

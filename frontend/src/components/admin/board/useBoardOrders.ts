import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery } from '@apollo/client/react'
import { useToast } from '../../../context/ToastContext'
import { UPDATE_ORDER_STATUS } from '../../../graphql/mutations'
import { GET_ACTIVE_ORDERS } from '../../../graphql/queries'
import { useSocketEvent } from '../../../hooks/useSocket'
import type { Order, OrderStatus, PaymentStatus } from '../../../types'
import { staffError } from '../staffError'
import { columnTitle, isOpen, movedMessage, previousStatus } from './flow'

interface ActiveOrders { activeOrders: Order[]; awaitingPaymentCount: number }
interface StatusChange { orderId: string; status: OrderStatus; expectedStatus: OrderStatus }

const POLL_MS = 30_000
// Two orders can arrive within one request. Joining the request already under way
// would answer the second event with a list that is missing it.
const FRESH = { queryDeduplication: false }
const NONE: ReadonlySet<string> = new Set()

/** The server counts cash as received when the order is handed over, and undoes that too. */
function paymentAfter(order: Order, to: OrderStatus): PaymentStatus {
  if (order.paymentMethod !== 'CASH') return order.paymentStatus
  if (to === 'COMPLETED') return 'PAID'
  return order.status === 'COMPLETED' ? 'UNPAID' : order.paymentStatus
}

const without = (set: ReadonlySet<string>, id: string) => new Set([...set].filter((x) => x !== id))

export function useBoardOrders() {
  const { data: current, previousData, loading, error, refetch } = useQuery<ActiveOrders>(GET_ACTIVE_ORDERS, {
    fetchPolicy: 'cache-and-network', pollInterval: POLL_MS, context: FRESH,
  })
  // A failed refresh must not empty the board.
  const data = current ?? previousData
  const refresh = useCallback(() => { refetch().catch(() => { /* shown through `error` */ }) }, [refetch])

  useSocketEvent('newOrder', refresh)
  useSocketEvent('orderUpdated', refresh)
  useSocketEvent('connect', refresh)
  useEffect(() => {
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [refresh])

  const orders = useMemo(() => data?.activeOrders.filter((o) => isOpen(o.status)), [data])
  return { orders, awaitingPayment: data?.awaitingPaymentCount ?? 0, loading, error, refresh }
}

export function useMoveOrder(refresh: () => void) {
  const [mutate] = useMutation<{ updateOrderStatus: Order }, StatusChange>(UPDATE_ORDER_STATUS)
  const { toast } = useToast()
  const [busy, setBusy] = useState(NONE)

  /** The order as the server now has it, or null if it refused. */
  const change = useCallback(async (order: Order, to: OrderStatus) => {
    setBusy((prev) => new Set(prev).add(order.id))
    try {
      const { data } = await mutate({
        variables: { orderId: order.id, status: to, expectedStatus: order.status },
        optimisticResponse: { updateOrderStatus: { ...order, status: to, paymentStatus: paymentAfter(order, to) } },
      })
      return data?.updateOrderStatus ?? null
    } catch (err) {
      toast(staffError(err), { tone: 'error' })
      refresh()
      return null
    } finally {
      setBusy((prev) => without(prev, order.id))
    }
  }, [mutate, refresh, toast])

  /** Moves an order that has just left, or is leaving, back to where it was. */
  const moveBack = useCallback(async (order: Order) => {
    const to = previousStatus(order.status)
    if (!to || !(await change(order, to))) return false
    refresh()
    toast(`Order ${order.orderNumber} is back in ${columnTitle(to)}`)
    return true
  }, [change, refresh, toast])

  const move = useCallback(async (order: Order, to: OrderStatus) => {
    const moved = await change(order, to)
    if (!moved) return false
    toast(movedMessage(order, to), { action: { label: 'Undo', onClick: () => { void moveBack(moved) } } })
    return true
  }, [change, moveBack, toast])

  return { busy, move, moveBack }
}

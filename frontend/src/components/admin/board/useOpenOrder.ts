import { useEffect, useRef, useState } from 'react'
import { useToast } from '../../../context/ToastContext'
import type { Order } from '../../../types'

/** The order whose details are open. Lets go of it once it leaves the board, so it cannot open again by itself. */
export function useOpenOrder(orders: Order[], busy: ReadonlySet<string>) {
  const [openId, setOpenId] = useState<string | null>(null)
  const { toast } = useToast()
  const order = orders.find((o) => o.id === openId) ?? null
  const last = useRef(order)

  useEffect(() => {
    if (order) {
      last.current = order
      return
    }
    if (!last.current) return
    // `busy` means this device moved it, and that has its own message.
    if (openId && !busy.has(openId)) toast(`Order ${last.current.orderNumber} was finished or cancelled by someone else`, { tone: 'info', duration: 6000 })
    last.current = null
    setOpenId(null)
  }, [order, openId, busy, toast])

  return [order, setOpenId] as const
}

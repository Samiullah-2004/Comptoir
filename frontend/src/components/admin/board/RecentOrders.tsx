import { useCallback, useState } from 'react'
import { useApolloClient, useQuery } from '@apollo/client/react'
import { GET_ACTIVE_ORDERS, GET_RECENT_ORDERS } from '../../../graphql/queries'
import { useSocketEvent } from '../../../hooks/useSocket'
import { formatPKR } from '../../../lib/pricing'
import type { Order } from '../../../types'
import Sheet from '../../Sheet'
import Collapse from '../../motion/Collapse'
import { ListSkeleton } from '../../StatusViews'
import { CheckIcon, ChevronIcon, XIcon } from '../../icons'
import { staffError } from '../staffError'
import { columnTitle, previousStatus } from './flow'
import { OrderDetails } from './OrderSheet'
import { formatTime } from './time'
import { useMoveOrder } from './useBoardOrders'

const LIMIT = 30

export default function RecentOrders({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Recent orders" width="sm:max-w-lg">
      <RecentList />
    </Sheet>
  )
}

function RecentList() {
  const client = useApolloClient()
  const refreshBoard = useCallback(() => { client.refetchQueries({ include: [GET_ACTIVE_ORDERS] }).catch(() => {}) }, [client])
  const { busy, moveBack } = useMoveOrder(refreshBoard)
  const { data, loading, error, refetch } = useQuery<{ recentOrders: Order[] }>(GET_RECENT_ORDERS, {
    variables: { limit: LIMIT }, fetchPolicy: 'cache-and-network',
  })
  const [openId, setOpenId] = useState<string | null>(null)
  useSocketEvent('orderUpdated', () => { refetch().catch(() => {}) })

  // Moving one back updates it in the cache before the list itself is fetched again.
  const orders = data?.recentOrders.filter((o) => o.status === 'COMPLETED' || o.status === 'CANCELLED')

  if (!orders) {
    return (
      <div className="px-5 pb-6 sm:px-6">
        {error && !loading ? (
          <div role="alert">
            <p className="mb-4 text-[17px]">{staffError(error)}</p>
            <button type="button" onClick={() => refetch().catch(() => {})} className="btn btn-primary">Try again</button>
          </div>
        ) : <ListSkeleton rows={6} className="h-16" />}
      </div>
    )
  }
  if (orders.length === 0) return <p className="px-5 pb-8 text-[17px] text-text-secondary sm:px-6">Orders land here once they are delivered, collected or cancelled.</p>

  return (
    <ul className="px-5 pb-6 sm:px-6">
      {orders.map((order) => {
        const expanded = order.id === openId
        const cancelled = order.status === 'CANCELLED'
        const back = previousStatus(order.status)
        return (
          <li key={order.id} className="border-b border-border last:border-0">
            <button type="button" aria-expanded={expanded} onClick={() => setOpenId(expanded ? null : order.id)} className="flex min-h-18 w-full items-center gap-3 py-3 text-left">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-raised ${cancelled ? 'text-tomato' : 'text-success'}`}>{cancelled ? <XIcon /> : <CheckIcon />}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold tabular-nums">{order.orderNumber}</span>
                <span className="block text-text-secondary">{cancelled ? 'Cancelled' : order.fulfilment === 'PICKUP' ? 'Collected' : 'Delivered'}, ordered {formatTime(order.placedAt ?? order.createdAt)}</span>
              </span>
              <span className={`font-bold tabular-nums ${cancelled ? 'text-text-secondary line-through' : ''}`}>{formatPKR(order.total)}</span>
              <ChevronIcon className={`text-text-secondary transition-transform ${expanded ? '-rotate-90' : 'rotate-90'}`} />
            </button>
            <Collapse open={expanded}>
              <div className="-mx-5 pb-2 pt-1 sm:-mx-6">
                <OrderDetails order={order} />
                {back && (
                  <div className="px-5 pb-4 sm:px-6">
                    <button type="button" disabled={busy.has(order.id)} onClick={() => { void moveBack(order) }} className="btn btn-secondary w-full">Put back in {columnTitle(back)}</button>
                  </div>
                )}
              </div>
            </Collapse>
          </li>
        )
      })}
    </ul>
  )
}

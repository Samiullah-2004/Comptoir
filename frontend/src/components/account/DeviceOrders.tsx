import { useQuery } from '@apollo/client/react'
import { Link } from 'react-router-dom'
import { TRACK_ORDER } from '../../graphql/queries'
import { useSocketEvent, useTrackRooms } from '../../hooks/useSocket'
import type { Order } from '../../types'
import ActiveOrder from './ActiveOrder'
import PastOrder from './PastOrder'
import { isActive } from './orderInfo'
import type { RecentOrder } from './recentOrders'

function DeviceOrder({ token, orderNumber }: RecentOrder) {
  const { data, error, refetch } = useQuery<{ trackOrder: Order | null }>(TRACK_ORDER, { variables: { token }, fetchPolicy: 'cache-and-network' })
  useSocketEvent<{ token?: string }>('orderUpdated', (e) => { if (e.token === token) refetch() })
  // Missed updates while the connection was down.
  useSocketEvent('connect', () => { refetch() })
  const name = orderNumber ? `Order ${orderNumber}` : 'Your order'

  // Never paid and then cancelled or replaced by a later order: nothing to look back on.
  if (data?.trackOrder?.status === 'CANCELLED' && !data.trackOrder.placedAt) return null
  if (data?.trackOrder) return isActive(data.trackOrder) ? <ActiveOrder order={data.trackOrder} /> : <PastOrder order={data.trackOrder} />
  if (data) return <p className="border-b border-border py-5 text-text-secondary">{name} is no longer available.</p>
  if (error) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <p><strong>{name}</strong><br /><span className="text-text-secondary">We couldn’t load the details just now.</span></p>
        <Link to={`/track/${token}`} className="btn btn-secondary">Track this order</Link>
      </div>
    )
  }
  return <div role="status" aria-label="Loading your order" className="skeleton h-36 rounded-[28px]" />
}

/** Orders placed from this browser, whether or not anyone was logged in. */
export default function DeviceOrders({ orders }: { orders: RecentOrder[] }) {
  useTrackRooms(orders.map((o) => o.token))
  return (
    <ul className="space-y-3">
      {orders.map((o) => <li key={o.token} className="empty:hidden"><DeviceOrder {...o} /></li>)}
    </ul>
  )
}

import { motion } from 'framer-motion'
import { useQuery } from '@apollo/client/react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { GET_MY_ORDERS } from '../../graphql/queries'
import { useSocketEvent, useTrackRooms } from '../../hooks/useSocket'
import { useReorder } from '../../hooks/useReorder'
import { SPRING_SOFT } from '../../lib/motion'
import { formatPKR } from '../../lib/pricing'
import type { Order } from '../../types'
import DishPhoto from '../DishPhoto'

/** Regulars see their last order first. Everyone else sees nothing. */
export default function OrderAgain() {
  const { user } = useAuth()
  const { data, refetch } = useQuery<{ myOrders: Order[] }>(GET_MY_ORDERS, { skip: !user, fetchPolicy: 'cache-and-network' })
  const reorder = useReorder()
  const orders = data?.myOrders ?? []
  const active = orders.find((o) => o.placedAt && ['PENDING', 'PREPARING', 'READY'].includes(o.status))
  const last = orders.find((o) => o.placedAt && o.status === 'COMPLETED')
  useTrackRooms(active ? [active.trackingToken] : [])
  useSocketEvent('orderUpdated', () => { refetch().catch(() => {}) }, !!active)
  if (!active && !last) return null
  const order = active ?? last!

  return (
    <section aria-label={active ? 'Your current order' : 'Order again'} className="mb-8 flex flex-wrap items-center gap-x-5 gap-y-4 rounded-[24px] bg-surface p-4 sm:p-5">
      <div className="flex -space-x-4">
        {/* Dealt out from one stack, like plates. */}
        {order.items.slice(0, 4).map((item, i) => (
          <motion.div key={item.id} initial={{ x: -i * 40, rotate: -90 }} animate={{ x: 0, rotate: 0 }} transition={{ ...SPRING_SOFT, delay: 0.08 }} className="relative w-14 rounded-full bg-surface ring-[3px] ring-surface"><DishPhoto url={item.menuItem.imageUrl} alt="" size={56} shape="disc" className="rounded-full" /></motion.div>
        ))}
      </div>
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-lg font-bold">{active ? 'Your order is on the go' : 'Same again?'}</p>
        <p className="line-clamp-1 text-text-secondary">{order.items.map((i) => `${i.quantity} ${i.menuItem.name}`).join(', ')}</p>
      </div>
      {active
        ? <Link to={`/track/${order.trackingToken}`} className="btn btn-primary max-sm:w-full">Follow it</Link>
        : <button type="button" onClick={() => reorder(order)} className="btn btn-primary max-sm:w-full">Order again {formatPKR(order.subtotal)}</button>}
    </section>
  )
}

import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { EASE, useReducedMotion } from '../../lib/motion'
import { formatPKR } from '../../lib/pricing'
import { statusLabel, type Order, type OrderStatus } from '../../types'
import DishPhoto from '../DishPhoto'
import { formatWhen, isUnpaid, itemSummary } from './orderInfo'

const PROGRESS: Record<OrderStatus, number> = { PENDING: 0.12, PREPARING: 0.5, READY: 0.85, COMPLETED: 1, CANCELLED: 0 }

/** The dish on its plate; the rim fills as the order moves along. */
function PlateRing({ order }: { order: Order }) {
  const reduced = useReducedMotion()
  const progress = isUnpaid(order) ? 0 : PROGRESS[order.status]
  return (
    <div className="relative w-24 shrink-0 p-2.5 sm:w-36 sm:p-3.5">
      <DishPhoto url={order.items[0]?.menuItem.imageUrl} alt="" size={130} shape="disc" className="rounded-full" />
      <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r="47" fill="none" strokeWidth="4.5" className="stroke-cream/20" />
        <motion.circle
          cx="50" cy="50" r="47" fill="none" strokeWidth="4.5" strokeLinecap="round"
          className={progress === 0 ? 'stroke-transparent' : 'stroke-mustard'}
          initial={{ pathLength: reduced ? progress : 0 }} animate={{ pathLength: progress }}
          transition={{ duration: reduced ? 0 : 1, ease: EASE }}
        />
      </svg>
    </div>
  )
}

/** An order that is still on its way, or still waiting for its payment. */
export default function ActiveOrder({ order }: { order: Order }) {
  const unpaid = isUnpaid(order)
  return (
    <article className="relative flex flex-wrap items-center gap-x-4 gap-y-4 rounded-[28px] bg-tile p-4 text-cream transition-colors hover:bg-stage sm:flex-nowrap sm:gap-x-6 sm:p-6">
      <PlateRing order={order} />
      <div className="min-w-0 flex-1 basis-40">
        <h3 aria-live="polite" className="text-2xl font-extrabold leading-tight sm:text-[2rem]">
          {unpaid ? 'Not paid yet' : statusLabel(order.status, order.fulfilment)}
        </h3>
        <p className="mt-1 text-cream/85">
          {unpaid ? `We start cooking once ${formatPKR(order.total).replace(' ', '\u00a0')} is paid.` : `${formatWhen(order.placedAt ?? order.createdAt)}, ${formatPKR(order.total)}`}
        </p>
        <p className="mt-1.5 line-clamp-2 text-[15px] text-cream/85">Order {order.orderNumber}: {itemSummary(order)}</p>
      </div>
      <Link
        to={`/track/${order.trackingToken}`} aria-label={unpaid ? `Pay for order ${order.orderNumber}` : `Follow order ${order.orderNumber}`}
        className="btn w-full bg-mustard text-[#2A0812] after:absolute after:inset-0 after:rounded-[28px] after:content-[''] hover:bg-[#F6C658] focus-visible:outline-cream sm:w-auto"
      >
        {unpaid ? 'Pay for order' : 'Follow order'}
      </Link>
    </article>
  )
}

import { Link } from 'react-router-dom'
import { useReorder } from '../../hooks/useReorder'
import { formatPKR } from '../../lib/pricing'
import { statusLabel, type Order } from '../../types'
import DishPhoto from '../DishPhoto'
import { CheckIcon, RepeatIcon, XIcon } from '../icons'
import { formatWhen, isUnpaid, itemSummary } from './orderInfo'

const MAX_PHOTOS = 3

function DishStack({ order }: { order: Order }) {
  const extra = order.items.length - MAX_PHOTOS
  return (
    <div aria-hidden className="flex shrink-0 -space-x-5 [&>div]:transition-transform [&>div]:duration-300 [&>div]:ease-out-expo [@media(hover:hover)]:hover:[&>div:nth-child(2)]:translate-x-2 [@media(hover:hover)]:hover:[&>div:nth-child(3)]:translate-x-4">
      {order.items.slice(0, MAX_PHOTOS).map((i) => (
        <div key={i.id} className="relative w-16 rounded-full ring-4 ring-bg"><DishPhoto url={i.menuItem.imageUrl} alt="" size={64} shape="disc" className="rounded-full" /></div>
      ))}
      {extra > 0 && <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-raised font-bold ring-4 ring-bg">+{extra}</span>}
    </div>
  )
}

export default function PastOrder({ order }: { order: Order }) {
  const reorder = useReorder()
  const unpaid = isUnpaid(order)
  const done = order.status === 'COMPLETED'
  return (
    <article className="grid gap-x-6 gap-y-3 border-b border-border py-5 sm:grid-cols-[10.5rem_minmax(0,1fr)] sm:items-center lg:grid-cols-[10.5rem_minmax(0,1fr)_auto]">
      <DishStack order={order} />
      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="text-lg font-bold leading-snug">{formatWhen(order.placedAt ?? order.createdAt)}</h3>
          <p className="shrink-0 text-lg font-bold text-accent-fg">{formatPKR(order.total)}</p>
        </div>
        <p className="mt-0.5 line-clamp-2 leading-snug">{itemSummary(order)}</p>
        <p className="mt-1.5 flex items-center gap-1.5 text-[15px] text-text-secondary">
          {done ? <CheckIcon className="h-[18px] w-[18px] text-success" /> : <XIcon className="h-4 w-4 text-tomato" />}
          <span>{unpaid ? 'Never paid, so not cooked' : statusLabel(order.status, order.fulfilment)}</span>
          <span className="ml-2">Order {order.orderNumber}</span>
        </p>
      </div>
      <div className="flex gap-2 sm:col-start-2 lg:col-start-3 lg:ml-4">
        <button type="button" onClick={() => reorder(order)} aria-label={`Order again: ${itemSummary(order)}`} className="group btn btn-secondary flex-1 whitespace-nowrap px-5! sm:flex-none">
          <RepeatIcon className="h-[18px] w-[18px] transition-transform duration-500 ease-out-expo group-hover:rotate-180 group-active:rotate-180" />Order again
        </button>
        <Link to={`/track/${order.trackingToken}`} aria-label={`See details of order ${order.orderNumber}`} className="inline-flex min-h-12 items-center justify-center whitespace-nowrap rounded-full px-4 font-bold text-accent-fg hover:bg-raised max-sm:flex-1">
          See details
        </Link>
      </div>
    </article>
  )
}

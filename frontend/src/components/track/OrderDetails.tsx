import type { ReactNode } from 'react'
import { brand } from '../../config/brand'
import { useReorder } from '../../hooks/useReorder'
import { formatPKR } from '../../lib/pricing'
import type { Order } from '../../types'
import DishPhoto from '../DishPhoto'
import { CardIcon, CashIcon, NoteIcon, PhoneIcon, PinIcon, RepeatIcon, UserIcon } from '../icons'
import CancelOrder from './CancelOrder'
import { canCancel, isFinished, paymentLine } from './orderStatus'

function Fact({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-4 border-b border-border py-4 last:border-0">
      <span className="mt-0.5 text-accent-fg">{icon}</span>
      <div className="min-w-0">
        <dt className="font-bold">{title}</dt>
        <dd className="mt-0.5 break-words text-text-secondary">{children}</dd>
      </div>
    </div>
  )
}

export default function OrderDetails({ order }: { order: Order }) {
  const reorder = useReorder()
  const pickup = order.fulfilment === 'PICKUP'
  const PayIcon = order.paymentMethod === 'CARD' ? CardIcon : CashIcon
  const sums: [string, number][] = [
    ['Subtotal', order.subtotal],
    [pickup ? 'Pickup' : 'Delivery', order.deliveryFee],
    ['Tax', order.tax],
  ]

  return (
    <div className="mx-auto grid max-w-[1200px] gap-x-20 gap-y-12 px-4 py-12 sm:px-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:py-20">
      <section aria-labelledby="ordered">
        <h2 id="ordered" className="mb-3 text-2xl font-bold">What you ordered</h2>
        <ul className="divide-y divide-border">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center gap-4 py-3.5">
              <div className="w-16 shrink-0 sm:w-20"><DishPhoto url={item.menuItem.imageUrl} alt="" size={80} className="rounded-[18px]" /></div>
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold leading-tight"><span className="tabular-nums">{item.quantity}</span><span className="sr-only"> times</span><span aria-hidden> x</span> {item.menuItem.name}</p>
                {item.note && <p className="mt-0.5 text-text-secondary">{item.note}</p>}
              </div>
              <p className="font-semibold tabular-nums">{formatPKR(item.priceAtOrder * item.quantity)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-2 border-t border-border pt-5">
          {sums.map(([label, amount]) => (
            <div key={label} className="flex justify-between text-text-secondary">
              <dt>{label}</dt>
              <dd className="font-semibold tabular-nums">{amount === 0 ? 'Free' : formatPKR(amount)}</dd>
            </div>
          ))}
          <div className="flex justify-between pt-1 text-xl font-extrabold"><dt>Total</dt><dd className="tabular-nums">{formatPKR(order.total)}</dd></div>
        </dl>
      </section>

      <section aria-labelledby="details">
        <h2 id="details" className="mb-1 text-2xl font-bold">{pickup ? 'Collecting it' : 'Bringing it to you'}</h2>
        <dl>
          {pickup ? (
            <Fact icon={<PinIcon />} title="Collect from">
              <a href={brand.mapUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline decoration-border underline-offset-4 hover:decoration-accent-fg">{brand.address}<span className="sr-only"> (opens the map)</span></a>
              <span className="block">{brand.hours}</span>
            </Fact>
          ) : (
            <Fact icon={<PinIcon />} title="Deliver to">{[order.address, order.area].filter(Boolean).join(', ')}</Fact>
          )}
          {(order.contactName || order.phone) && <Fact icon={<UserIcon />} title={order.contactName ?? 'Contact'}>{order.phone}</Fact>}
          <Fact icon={<PayIcon />} title="Payment">{paymentLine(order)}</Fact>
          {order.notes && <Fact icon={<NoteIcon />} title="Your note">{order.notes}</Fact>}
        </dl>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {isFinished(order) && <button type="button" onClick={() => reorder(order)} className="btn btn-primary max-sm:w-full"><RepeatIcon />Order this again</button>}
          <a href={brand.phone.href} className="btn btn-secondary max-sm:w-full"><PhoneIcon />Call {brand.phone.display}</a>
          {order.placedAt && canCancel(order) && <CancelOrder order={order} className="px-3 text-accent-fg max-sm:mx-auto" />}
        </div>
      </section>
    </div>
  )
}

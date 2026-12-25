import { useState } from 'react'
import { formatPKR } from '../../../lib/pricing'
import type { Order } from '../../../types'
import Sheet from '../../Sheet'
import { columnTitle, isOpen, previousStatus } from './flow'
import { Address, OrderLines, PaymentChip, PhoneLink } from './OrderParts'
import { formatTime } from './time'

interface Props {
  order: Order | null
  onClose: () => void
  onMoveBack: (order: Order) => Promise<boolean>
  /** A cancelled order leaves the board at once, and that closes the sheet. */
  onCancel: (order: Order) => Promise<boolean>
}

/** Everything about one open order, and the two things that should not be a single tap. */
export default function OrderSheet({ order, ...rest }: Props) {
  // Keep the last order so the sheet has content while it slides away.
  const [last, setLast] = useState(order)
  if (order && order !== last) setLast(order)
  const shown = order ?? last
  return shown && <Details key={shown.id} order={shown} open={!!order} {...rest} />
}

function Details({ order, open, onClose, onMoveBack, onCancel }: Omit<Props, 'order'> & { order: Order; open: boolean }) {
  const [cancelling, setCancelling] = useState(false)
  const [working, setWorking] = useState(false)
  const back = previousStatus(order.status)
  // The order can also leave the board while the question is open.
  if (!open && cancelling) setCancelling(false)

  async function moveBack() {
    setWorking(true)
    const done = await onMoveBack(order)
    setWorking(false)
    if (done) onClose()
  }

  return (
    <Sheet
      open={open} onClose={onClose} side="center" title={cancelling ? `Cancel order ${order.orderNumber}?` : `Order ${order.orderNumber}`}
      footer={cancelling ? (
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <button type="button" onClick={() => { void onCancel(order) }} className="btn btn-secondary flex-1 border-tomato! bg-transparent! text-tomato!">Cancel the order</button>
          <button type="button" onClick={() => setCancelling(false)} className="btn btn-primary flex-1">Keep the order</button>
        </div>
      ) : isOpen(order.status) && (
        <div className="flex flex-col gap-3 sm:flex-row">
          {back && order.status !== 'PENDING' && (
            <button type="button" disabled={working} onClick={moveBack} className="btn btn-secondary flex-1">Move back to {columnTitle(back)}</button>
          )}
          <button type="button" onClick={() => setCancelling(true)} className="btn btn-secondary flex-1 bg-transparent! text-tomato!">Cancel order</button>
        </div>
      )}
    >
      {cancelling ? (
        <div className="space-y-3 px-5 pb-6 text-[17px] leading-relaxed sm:px-6">
          <p>{order.contactName || 'The customer'} will see on their tracking page that the order was cancelled. It helps to call them first.</p>
          <PhoneLink order={order} />
          {order.paymentStatus === 'PAID'
            ? <p className="rounded-[14px] bg-mustard px-4 py-3 font-bold text-[#2A0812]">Cancelling does not send the money back. Refund {formatPKR(order.total)} for this order in your Stripe dashboard.</p>
            : <p className="text-text-secondary">No money has been taken, so there is nothing to refund.</p>}
        </div>
      ) : (
        <OrderDetails order={order} />
      )}
    </Sheet>
  )
}

export function OrderDetails({ order }: { order: Order }) {
  return (
    <div className="space-y-5 px-5 pb-6 sm:px-6">
      <p className="text-text-secondary">Ordered {formatTime(order.placedAt ?? order.createdAt)}, for {order.fulfilment === 'DELIVERY' ? 'delivery' : 'pickup'}</p>
      <OrderLines order={order} />
      <div className="border-t border-border pt-4">
        <p className="text-[17px] font-bold">{order.contactName || 'No name given'}</p>
        <PhoneLink order={order} />
        <Address order={order} />
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 border-t border-border pt-4 tabular-nums">
        <dt className="text-text-secondary">Food</dt><dd className="text-right">{formatPKR(order.subtotal)}</dd>
        {order.deliveryFee > 0 && <><dt className="text-text-secondary">Delivery</dt><dd className="text-right">{formatPKR(order.deliveryFee)}</dd></>}
        <dt className="text-text-secondary">Tax</dt><dd className="text-right">{formatPKR(order.tax)}</dd>
        <dt className="text-lg font-bold">Total</dt><dd className="text-right text-lg font-bold">{formatPKR(order.total)}</dd>
      </dl>
      <PaymentChip order={order} />
    </div>
  )
}

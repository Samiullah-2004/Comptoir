import type { ReactNode } from 'react'
import { formatPKR } from '../../../lib/pricing'
import type { Order } from '../../../types'
import { CashIcon, CheckIcon, NoteIcon, PhoneIcon, PinIcon } from '../../icons'
import { owesCash } from './flow'

/** What the customer asked for. Always mustard, so nobody cooks past it. */
export function KitchenNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-2 rounded-[12px] bg-mustard px-3 py-2.5 text-[17px] font-bold leading-snug text-[#2A0812]">
      <NoteIcon className="mt-px h-5 w-5" />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  )
}

export function OrderLines({ order }: { order: Order }) {
  return (
    <div className="space-y-3">
      {order.notes && <KitchenNote><span className="block text-sm font-semibold">For the whole order</span>{order.notes}</KitchenNote>}
      <ul className="space-y-3">
        {order.items.map((line) => (
          <li key={line.id}>
            <p className="flex items-baseline gap-2.5 text-[19px] font-bold leading-tight">
              <span className="min-w-10 shrink-0 text-[26px] font-extrabold leading-none tabular-nums">{line.quantity}<span className="ml-1 text-lg font-semibold text-text-secondary">x</span></span>
              <span className="min-w-0 break-words">{line.menuItem.name}</span>
            </p>
            {line.note && <div className="mt-2"><KitchenNote>{line.note}</KitchenNote></div>}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function PaymentChip({ order }: { order: Order }) {
  if (owesCash(order)) {
    return <p className="inline-flex items-center gap-2 text-[17px] font-bold text-accent-fg"><CashIcon className="h-6 w-6" />Collect {formatPKR(order.total)} cash</p>
  }
  if (order.paymentStatus === 'PAID') {
    return <p className="inline-flex items-center gap-2 text-[17px] font-bold text-success"><CheckIcon className="h-6 w-6" />{order.paymentMethod === 'CASH' ? 'Paid in cash' : 'Paid by card'}</p>
  }
  return <p className="text-[17px] font-bold">{order.status === 'CANCELLED' ? 'Nothing to collect' : 'Not paid'}</p>
}

export function PhoneLink({ order }: { order: Order }) {
  if (!order.phone) return null
  return (
    <a href={`tel:${order.phone}`} className="inline-flex min-h-11 items-center gap-2 rounded-full font-semibold text-accent-fg underline decoration-1 underline-offset-4">
      <PhoneIcon className="h-[18px] w-[18px]" />{order.phone.replace(/^(\d{4})(\d+)$/, '$1 $2')}
    </a>
  )
}

export function Address({ order }: { order: Order }) {
  if (order.fulfilment !== 'DELIVERY') return null
  return (
    <p className="flex gap-2 leading-snug">
      <PinIcon className="mt-0.5 h-[18px] w-[18px] text-text-secondary" />
      <span className="min-w-0 break-words">{[order.address, order.area].filter(Boolean).join(', ')}</span>
    </p>
  )
}

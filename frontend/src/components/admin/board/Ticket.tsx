import { memo } from 'react'
import { motion } from 'framer-motion'
import { SPRING_SOFT } from '../../../lib/motion'
import type { Order } from '../../../types'
import { AlertIcon, ClockIcon, DotsIcon, ScooterIcon, StoreIcon } from '../../icons'
import { LATE_AFTER, nextLabel, WARN_AFTER } from './flow'
import { Address, OrderLines, PaymentChip, PhoneLink } from './OrderParts'
import { formatAge, useAge } from './time'

interface FaceProps {
  order: Order
  busy: boolean
  onAdvance: (order: Order) => void
  onMore: (id: string) => void
}

interface Props extends FaceProps {
  fresh: boolean
  onSettled: (id: string) => void
  /** Changes when tickets are added, moved or removed, and only then are positions measured. */
  arrangement: string
}

/** The moving frame. Slides between columns while its contents stay untouched. */
export default function Ticket({ fresh, onSettled, arrangement, ...face }: Props) {
  const { id } = face.order
  return (
    <motion.li
      layout="position" layoutId={id} layoutDependency={arrangement} transition={SPRING_SOFT}
      initial={fresh ? { opacity: 0, y: -16 } : false} animate={{ opacity: 1, y: 0 }}
      className="relative"
    >
      <TicketFace {...face} />
      {fresh && (
        <motion.span
          aria-hidden className="pointer-events-none absolute -inset-1 rounded-[24px] border-4 border-accent-fg"
          initial={{ opacity: 1 }} animate={{ opacity: [1, 0.25, 1, 0.25, 1, 1, 0] }} transition={{ duration: 5, times: [0, 0.1, 0.2, 0.3, 0.4, 0.85, 1] }}
          onAnimationComplete={() => onSettled(id)}
        />
      )}
    </motion.li>
  )
}

const TicketFace = memo(function TicketFace({ order, busy, onAdvance, onMore }: FaceProps) {
  return (
    <article id={`ticket-${order.id}`} tabIndex={-1} aria-label={`Order ${order.orderNumber}`} className="relative overflow-hidden rounded-[20px] border border-border bg-surface">
      <TicketHead order={order} />
      <div className="px-4 pb-4 pt-1"><OrderLines order={order} /></div>

      {/* Above the tear is for the cook, below it for whoever hands the food over. */}
      <div aria-hidden className="relative mx-3 border-t-2 border-dashed border-border before:absolute before:-left-5 before:-top-[9px] before:h-4 before:w-4 before:rounded-full before:border before:border-border before:bg-bg before:content-[''] after:absolute after:-right-5 after:-top-[9px] after:h-4 after:w-4 after:rounded-full after:border after:border-border after:bg-bg after:content-['']" />

      <div className="px-4 pb-4 pt-2">
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 break-words text-[17px] font-bold leading-tight">{order.contactName || 'No name given'}</p>
          <button type="button" onClick={() => onMore(order.id)} aria-label={`More for order ${order.orderNumber}`} className="icon-btn -mr-2"><DotsIcon className="h-6 w-6" /></button>
        </div>
        <PhoneLink order={order} />
        <Address order={order} />
        <div className="mt-3"><PaymentChip order={order} /></div>
        <button type="button" disabled={busy} onClick={() => onAdvance(order)} className="btn btn-primary mt-4 min-h-14! w-full px-3! text-lg">
          {nextLabel(order)}<span className="sr-only">, order {order.orderNumber}</span>
        </button>
      </div>
    </article>
  )
})

function TicketHead({ order }: { order: Order }) {
  const age = useAge(order)
  const late = age >= LATE_AFTER
  const warn = !late && age >= WARN_AFTER
  const delivery = order.fulfilment === 'DELIVERY'
  return (
    <header className={`mb-2 px-4 pt-3 ${late ? 'bg-tomato/85 pb-3 text-[#2A0812] dark:bg-tomato' : 'pb-1'}`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[34px] font-extrabold leading-none tabular-nums"><span className="sr-only">Order </span>{order.orderNumber}</h3>
        <p className={`flex min-h-8 items-center gap-1.5 text-[17px] font-bold tabular-nums ${warn ? '-mr-1 rounded-full bg-mustard pl-2 pr-3 text-[#2A0812]' : ''}`}>
          {late || warn ? <AlertIcon /> : <ClockIcon className="text-text-secondary" />}
          <span className="whitespace-nowrap">{formatAge(age)}</span>
        </p>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[17px] font-bold">
        <p className="flex items-center gap-2">
          {delivery ? <ScooterIcon className="h-6 w-6" /> : <StoreIcon className="h-6 w-6" />}
          {delivery ? (order.status === 'READY' ? 'With the rider' : 'Delivery') : 'Pickup'}
        </p>
        {late && <p>Late</p>}
      </div>
    </header>
  )
}

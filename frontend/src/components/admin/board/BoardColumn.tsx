import { useEffect, useRef, type ReactNode } from 'react'
import type { Order } from '../../../types'
import NumberTicker from '../../motion/NumberTicker'
import type { COLUMNS } from './flow'
import Ticket from './Ticket'

interface Props {
  column: (typeof COLUMNS)[number]
  orders: Order[]
  busy: ReadonlySet<string>
  fresh: ReadonlySet<string>
  arrangement: string
  /** Phones name the column in the switcher above it. */
  hideTitle?: boolean
  /** Sits beside the title. */
  action?: ReactNode
  onSettled: (id: string) => void
  onAdvance: (order: Order) => void
  onMore: (id: string) => void
}

export default function BoardColumn({ column, orders, busy, fresh, arrangement, hideTitle, action, onSettled, onAdvance, onMore }: Props) {
  const headingId = `column-${column.status}`
  const section = useRef<HTMLElement>(null)

  // The page scrolls as one, so a short column would be left behind beside a long one.
  // This pins it as soon as its last ticket is in view. The headings pin at 64px.
  useEffect(() => {
    const el = section.current
    if (!el || hideTitle) return
    const update = () => { el.style.top = `min(64px, calc(100dvh - ${el.offsetHeight + 24}px))` }
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      observer.disconnect()
      el.style.top = ''
    }
  }, [hideTitle])

  return (
    <section ref={section} aria-labelledby={headingId} className={`min-w-0 ${hideTitle ? '' : 'sticky'}`}>
      <div className={hideTitle ? 'mb-3 [&>button]:w-full' : 'sticky top-16 z-20 -mx-1 mb-3 flex min-h-14 items-center gap-2.5 bg-bg px-1'}>
        <h2 id={headingId} tabIndex={-1} className={hideTitle ? 'sr-only' : 'flex items-center gap-2.5 text-[22px] font-extrabold'}>
          {column.title}
          <Count value={orders.length} strong={column.status === 'PENDING'} />
        </h2>
        {!hideTitle && <span className="flex-1" />}
        {action}
      </div>
      {orders.length > 0 ? (
        <ul className="space-y-4">
          {orders.map((order) => (
            <Ticket
              key={order.id} order={order} busy={busy.has(order.id)} fresh={order.status === 'PENDING' && fresh.has(order.id)} arrangement={arrangement}
              onSettled={onSettled} onAdvance={onAdvance} onMore={onMore}
            />
          ))}
        </ul>
      ) : (
        <p className="rounded-[20px] border-2 border-dashed border-border px-5 py-8 text-[17px] leading-relaxed text-text-secondary">{column.empty}</p>
      )}
    </section>
  )
}

export function Count({ value, strong }: { value: number; strong?: boolean }) {
  return (
    <span className={`flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-[17px] font-extrabold tabular-nums ${strong && value > 0 ? 'bg-mustard text-[#2A0812]' : 'bg-raised text-text'}`}><NumberTicker value={value} /></span>
  )
}

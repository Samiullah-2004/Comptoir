import { useId, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Link } from 'react-router-dom'
import type { CartLine } from '../../context/CartContext'
import { formatPKR } from '../../lib/pricing'
import type { Fulfilment } from '../../types'
import { CartLineRow } from '../CartDrawer'
import DishPhoto from '../DishPhoto'
import Collapse from '../motion/Collapse'
import NumberTicker from '../motion/NumberTicker'
import { ChevronIcon } from '../icons'

export interface Totals { subtotal: number; deliveryFee: number; tax: number; taxRate: number; total: number }

export function SummaryLines({ lines }: { lines: CartLine[] }) {
  return (
    <ul>
      <AnimatePresence initial={false}>
        {lines.map((line) => <CartLineRow key={line.lineId} line={line} />)}
      </AnimatePresence>
    </ul>
  )
}

export function SummaryTotals({ totals, fulfilment }: { totals: Totals; fulfilment: Fulfilment }) {
  const rows: [string, number][] = [
    ['Subtotal', totals.subtotal],
    [fulfilment === 'PICKUP' ? 'Pickup' : 'Delivery', totals.deliveryFee],
    [`Tax (${Math.round(totals.taxRate * 100)}%)`, totals.tax],
  ]
  return (
    <dl className="space-y-2">
      {rows.map(([label, amount]) => (
        <div key={label} className="flex justify-between gap-4 text-text-secondary">
          <dt>{label}</dt>
          <dd className="font-semibold tabular-nums"><NumberTicker value={amount} format={(n) => (n === 0 ? 'Free' : formatPKR(n))} /></dd>
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-4 pt-1 text-xl font-extrabold">
        <dt>Total</dt>
        <dd><NumberTicker value={totals.total} format={formatPKR} /></dd>
      </div>
    </dl>
  )
}

export function AddMoreLink() {
  return <Link to="/" className="inline-flex min-h-11 items-center font-bold text-accent-fg underline-offset-4 hover:underline">Add more dishes</Link>
}

interface SummaryProps { lines: CartLine[]; totals: Totals; fulfilment: Fulfilment }

/** Phones: one line with the essentials, open it to change anything. */
export function CompactSummary({ lines, totals, fulfilment }: SummaryProps) {
  const [open, setOpen] = useState(false)
  const panel = useId()
  const count = lines.reduce((n, l) => n + l.quantity, 0)
  return (
    <section aria-label="Your order" className="rounded-[24px] bg-surface">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={panel} className="flex min-h-18 w-full items-center gap-3 rounded-[24px] px-4 py-3 text-left">
        <span className="flex shrink-0">
          {lines.slice(0, 3).map((l, i) => (
            <span key={l.lineId} className={`block w-11 rounded-full ring-[3px] ring-surface ${['', '-ml-4 max-[359px]:hidden', '-ml-4 max-[389px]:hidden'][i]}`}><DishPhoto url={l.imageUrl} alt="" size={48} shape="disc" className="rounded-full" /></span>
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block whitespace-nowrap font-bold leading-tight">{count} {count === 1 ? 'item' : 'items'}</span>
          <span className="block text-[15px] text-text-secondary">{open ? 'Hide' : 'See or change'}</span>
        </span>
        <span className="font-bold"><NumberTicker value={totals.total} format={formatPKR} /></span>
        <ChevronIcon className={`h-5 w-5 transition-transform duration-200 ${open ? '-rotate-90' : 'rotate-90'}`} />
      </button>
      <Collapse id={panel} open={open}>
        <div className="border-t border-border px-4 pb-5">
          <SummaryLines lines={lines} />
          <div className="mb-3"><AddMoreLink /></div>
          <SummaryTotals totals={totals} fulfilment={fulfilment} />
        </div>
      </Collapse>
    </section>
  )
}

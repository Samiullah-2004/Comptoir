import { Fragment, useId, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { EASE } from '../../../lib/motion'
import type { Order } from '../../../types'
import { ChevronIcon } from '../../icons'

const KEY = 'to-make-open'

function readOpen() {
  try { return localStorage.getItem(KEY) === '1' } catch { return false }
}

/** Everything still to be cooked, added up across orders, so it can be made in batches. */
export default function ToMakeStrip({ orders }: { orders: Order[] }) {
  const [open, setOpen] = useState(readOpen)
  const panel = useId()
  const dishes = useMemo(() => {
    const totals = new Map<string, { name: string; quantity: number }>()
    for (const order of orders) {
      if (order.status === 'READY') continue
      for (const { menuItem, quantity } of order.items) {
        const seen = totals.get(menuItem.id)
        totals.set(menuItem.id, { name: menuItem.name, quantity: (seen?.quantity ?? 0) + quantity })
      }
    }
    return [...totals].map(([id, dish]) => ({ id, ...dish })).sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name))
  }, [orders])
  if (dishes.length === 0) return null

  function toggle() {
    setOpen(!open)
    try { localStorage.setItem(KEY, open ? '0' : '1') } catch { /* storage blocked */ }
  }

  return (
    <section aria-label="Still to make" className="mb-5 rounded-[20px] bg-raised">
      <button type="button" onClick={toggle} aria-expanded={open} aria-controls={panel} className="flex min-h-13 w-full items-center gap-3 rounded-[20px] px-4 text-left">
        <span className="shrink-0 text-[17px] font-bold">Still to make</span>
        <span className="min-w-0 flex-1 truncate text-text-secondary">{!open && dishes.map((d, i) => <Fragment key={d.id}>{i > 0 && ', '}<b className="font-extrabold text-accent-fg tabular-nums">{d.quantity}</b> {d.name}</Fragment>)}</span>
        <ChevronIcon className={`transition-transform ${open ? '-rotate-90' : 'rotate-90'}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={panel} className="overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: EASE }}>
            <ul className="flex flex-wrap gap-x-7 gap-y-2 px-4 pb-4">
              {dishes.map((d) => (
                <li key={d.id} className="flex items-baseline gap-2 text-[17px] font-semibold">
                  <span className="text-2xl font-extrabold leading-none text-accent-fg tabular-nums">{d.quantity}</span>{d.name}
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

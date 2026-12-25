import { AnimatePresence, motion } from 'framer-motion'
import type { CartLine } from '../../context/CartContext'
import { useCart } from '../../context/CartContext'
import { EASE } from '../../lib/motion'
import { formatPKR } from '../../lib/pricing'
import type { PaymentMethod } from '../../types'
import NumberTicker from '../motion/NumberTicker'
import { AlertIcon } from '../icons'

interface Props {
  payment: PaymentMethod
  total: number
  /** What the button is waiting for, if anything. */
  busy: 'placing' | 'leaving' | null
  closedMessage: string | null
  soldOut: CartLine[]
  /** What went wrong the last time the button was pressed. */
  error: string | null
}

/** The order button, with every reason it might not work right beside it. */
export default function SubmitPanel({ payment, total, busy, closedMessage, soldOut, error }: Props) {
  const { removeItem } = useCart()
  const card = payment === 'CARD'
  const blocked = !!closedMessage || soldOut.length > 0

  return (
    <div>
      <div role="alert">
        {closedMessage ? (
          <p className="mb-3 rounded-[16px] bg-mustard px-4 py-3 font-bold text-[#2A0812] [overflow-wrap:anywhere]">{closedMessage}</p>
        ) : soldOut.length > 0 ? (
          <ul className="mb-3 space-y-1">
            {soldOut.map((line) => (
              <li key={line.lineId} className="flex items-center gap-2">
                <AlertIcon className="h-5 w-5 text-tomato" />
                <span className="min-w-0 flex-1 text-[15px] font-semibold leading-snug">{line.name} is sold out today.</span>
                <button type="button" onClick={() => removeItem(line.lineId)} aria-label={`Remove ${line.name}`} className="h-11 shrink-0 rounded-full border-[1.5px] border-border px-4 text-[15px] font-bold hover:border-accent-fg">Remove it</button>
              </li>
            ))}
          </ul>
        ) : error ? (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1, x: [0, -7, 6, -4, 2, 0] }} transition={{ duration: 0.4 }} className="mb-3 flex items-start gap-2 text-[15px] font-semibold leading-snug"><AlertIcon className="mt-px h-5 w-5 text-tomato" />{error}</motion.p>
        ) : null}
      </div>
      <button type="submit" disabled={blocked || !!busy} aria-busy={!!busy} className="btn btn-primary h-14 w-full overflow-hidden text-lg">
        {/* One line slides out as the other comes in; the button itself never changes size. */}
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={busy ?? 'ready'} initial={{ y: 26, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -26, opacity: 0 }} transition={{ duration: 0.28, ease: EASE }}
            className="inline-flex items-center gap-2 whitespace-nowrap"
          >
            {busy ? (
              <>
                <span aria-hidden className="h-5 w-5 animate-spin rounded-full border-[2.5px] border-current/30 border-t-current" />
                {busy === 'leaving' ? 'Opening secure payment' : 'Placing your order'}
              </>
            ) : (
              <span>{card ? 'Pay' : 'Place order'} <NumberTicker value={total} format={formatPKR} />{card && ' by card'}</span>
            )}
          </motion.span>
        </AnimatePresence>
      </button>
    </div>
  )
}

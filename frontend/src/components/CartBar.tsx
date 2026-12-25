import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useAnimate } from 'framer-motion'
import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { prefersReducedMotion, SPRING, SPRING_POP } from '../lib/motion'
import { formatPKR } from '../lib/pricing'
import NumberTicker from './motion/NumberTicker'
import { ChevronIcon } from './icons'

/** Phones only: the order is always one thumb-tap away. */
export default function CartBar() {
  const { count, total } = useCart()
  const [bar, move] = useAnimate<HTMLAnchorElement>()
  const before = useRef(count)

  // A nudge for every dish that lands in a bar that is already there.
  useEffect(() => {
    const added = before.current > 0 && count > before.current
    before.current = count
    if (added && bar.current && !prefersReducedMotion()) move(bar.current, { y: [0, -7, 0] }, SPRING_POP)
  }, [count, bar, move])

  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.div
          initial={{ y: '130%' }} animate={{ y: 0 }} exit={{ y: '130%' }} transition={SPRING}
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden"
        >
          <Link ref={bar} to="/checkout" data-cart-target className="group pointer-events-auto flex h-15 items-center gap-3 rounded-full bg-accent pl-2 pr-4 font-bold text-on-accent shadow-[0_10px_30px_-6px_rgba(0,0,0,0.55)] active:bg-accent-hover">
            <span className="flex h-11 min-w-11 items-center justify-center rounded-full bg-on-accent px-2 text-accent"><NumberTicker value={count} /></span>
            <span className="flex-1 text-lg">Checkout</span>
            <NumberTicker value={total} format={formatPKR} />
            <ChevronIcon className="-ml-1.5 h-5 w-5 transition-transform group-active:translate-x-1" />
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

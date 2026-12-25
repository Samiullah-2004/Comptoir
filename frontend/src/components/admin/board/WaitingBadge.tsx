import { motion } from 'framer-motion'
import { SPRING_POP } from '../../../lib/motion'
import { useStaffOrders } from './staffOrders'

/** Sits on the corner of the Orders tab, so the tabs never shift when an order comes in. */
export default function WaitingBadge() {
  const count = useStaffOrders().waiting.length
  if (count === 0) return null
  return (
    <motion.span key={count} initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={SPRING_POP} className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-mustard px-1 text-xs font-extrabold tabular-nums text-[#2A0812] ring-2 ring-bg">
      {count}<span className="sr-only"> waiting</span>
    </motion.span>
  )
}

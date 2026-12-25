import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { EASE, useReducedMotion } from '../../lib/motion'

/**
 * A list row that makes its own room as it slides in, and closes the gap as it leaves, so
 * whatever holds the list (a sheet, a form) changes height with it instead of jumping.
 */
export default function CollapseItem({ from = -28, to = 72, className = '', children }: { from?: number; to?: number; className?: string; children: ReactNode }) {
  const reduced = useReducedMotion()
  return (
    <motion.li
      className={className} initial={{ height: 0, opacity: 0, x: from }}
      animate={{ height: 'auto', opacity: 1, x: 0, transitionEnd: { overflow: 'visible' } }}
      exit={{ height: 0, opacity: 0, x: to, overflow: 'hidden' }}
      style={{ overflow: 'hidden' }} transition={reduced ? { duration: 0 } : { duration: 0.28, ease: EASE, opacity: { duration: 0.18 } }}
    >
      {children}
    </motion.li>
  )
}

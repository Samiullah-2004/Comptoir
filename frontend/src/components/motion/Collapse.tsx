import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { EASE, useReducedMotion } from '../../lib/motion'

/** Opens and closes a block in the flow of a form. Only ever in answer to a tap, one at a time. */
export default function Collapse({ open, id, className = '', children }: { open: boolean; id?: string; className?: string; children: ReactNode }) {
  const reduced = useReducedMotion()
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          id={id} className={className} initial={{ height: 0, opacity: 0 }}
          // Clipped while it moves, open once it rests, so focus rings are never cut.
          animate={{ height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } }}
          exit={{ height: 0, opacity: 0, overflow: 'hidden' }}
          style={{ overflow: 'hidden' }} transition={reduced ? { duration: 0 } : { duration: 0.32, ease: EASE, opacity: { duration: 0.2 } }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

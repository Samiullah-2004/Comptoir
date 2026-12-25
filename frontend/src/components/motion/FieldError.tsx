import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { AlertIcon } from '../icons'
import { useReducedMotion } from '../../lib/motion'

/** What is wrong with a field. It arrives with a small shake of the head, once. */
export default function FieldError({ id, children }: { id: string; children: ReactNode }) {
  const reduced = useReducedMotion()
  return (
    <motion.p
      id={id} initial={reduced ? false : { opacity: 0 }} animate={reduced ? undefined : { opacity: 1, x: [0, -7, 6, -4, 2, 0] }} transition={{ duration: 0.4 }}
      className="mt-1.5 flex items-start gap-1.5 text-[15px] font-semibold"
    >
      <AlertIcon className="mt-px h-5 w-5 text-tomato" /><span>{children}</span>
    </motion.p>
  )
}

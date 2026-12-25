import { motion, useAnimate } from 'framer-motion'
import { prefersReducedMotion } from '../../lib/motion'

const NUDGE = { rotate: [0, -14, 11, -7, 4, 0], y: [0, -10, 0, -3, 0, 0] }

/** The logo on an empty page. It hops when it appears, and again for anyone who pokes it. */
export default function Wobble({ className = '' }: { className?: string }) {
  const [mark, move] = useAnimate<HTMLImageElement>()
  return (
    <motion.img
      ref={mark} src="/logo-mark.webp" alt="" width={256} height={256} draggable={false}
      className={`h-auto origin-bottom select-none ${className}`}
      initial={{ scale: 0.8, rotate: -10 }} animate={{ scale: 1, ...NUDGE }} transition={{ duration: 0.75 }}
      onPointerDown={() => { if (!prefersReducedMotion()) move(mark.current, NUDGE, { duration: 0.75 }) }}
    />
  )
}

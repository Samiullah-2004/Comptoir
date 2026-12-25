import { useEffect, useState, type ReactNode } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { useReducedMotion } from '../../lib/motion'

export interface Opening {
  /** Centre of the circle, in px inside the nearest size container. */
  x: number
  y: number
  /** Where it starts, and how far it has to grow to clear every corner. */
  radius: number
  reach: number
}

/**
 * Opens its content as a growing circle, inside a size container it fills. A round window
 * scales up while what is behind it scales down by the same amount, so the browser only
 * moves layers. An animated clip-path would repaint the photo on every frame.
 */
export default function Iris({ open, from: { x, y, radius, reach }, children }: { open: boolean; from: Opening; children: ReactNode }) {
  const reduced = useReducedMotion()
  const [done, setDone] = useState(false)
  const scale = useMotionValue(reduced ? 1 : Math.max(6, radius) / reach)
  const counter = useTransform(scale, (s) => 1 / s)

  useEffect(() => {
    if (!open) return
    const run = animate(scale, 1, { duration: reduced ? 0 : 0.95, ease: [0.5, 0, 0.1, 1], onComplete: () => setDone(true) })
    return () => run.stop()
  }, [open, reduced, scale])

  // Once open the window goes, so a screen that grows later is never cut to a circle.
  const whole = done || reduced
  return (
    <motion.div
      className={`absolute transition-opacity duration-200 ${whole ? 'inset-0' : 'overflow-hidden rounded-full will-change-transform'} ${open ? '' : 'opacity-0'}`}
      style={{ scale, ...(whole ? {} : { left: x - reach, top: y - reach, width: reach * 2, height: reach * 2 }) }}
    >
      <motion.div
        className={`absolute h-[100cqh] w-[100cqw] ${whole ? '' : 'will-change-transform'}`}
        style={{ scale: counter, transformOrigin: `${x}px ${y}px`, left: whole ? 0 : reach - x, top: whole ? 0 : reach - y }}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}

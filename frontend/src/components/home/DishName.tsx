import type { CSSProperties } from 'react'
import { AnimatePresence, motion, type Variants } from 'framer-motion'
import { EASE, useReducedMotion } from '../../lib/motion'

const rise: Variants = {
  below: { y: '118%', rotate: 9 },
  set: (i: number) => ({ y: '0%', rotate: 0, transition: { duration: 0.85, delay: 0.2 + i * 0.024, ease: EASE } }),
  above: (i: number) => ({ y: '-118%', transition: { duration: 0.3, delay: i * 0.008, ease: [0.5, 0, 0.9, 0.4] } }),
}
const swap: Variants = {
  below: { opacity: 0 },
  set: { opacity: 1, transition: { duration: 0.2 } },
  above: { opacity: 0, transition: { duration: 0 } },
}

/** The name on the stage. Its letters rise from behind each line while the old ones leave the same way. */
export default function DishName({ lines, play, className }: { lines: readonly string[]; play: boolean; className: string }) {
  const reduced = useReducedMotion()
  const name = lines.join(' ')
  // Short names are set larger, so each one fills about the same width.
  const fit = Math.min(1.42, 11.5 / Math.max(...lines.map((l) => l.length)))
  return (
    <div className="grid items-end">
      <span className="sr-only">{name}</span>
      <AnimatePresence>
        <motion.p
          key={name} aria-hidden className={`[grid-area:1/1] ${className}`} style={{ '--fit': fit } as CSSProperties}
          initial="below" animate={play ? 'set' : 'below'} exit="above"
        >
          {lines.map((line, l) => (
            // The padding stops the mask from cutting the slant and the descenders.
            <span key={l} className="-mx-[0.1em] -mb-[0.24em] -mt-[0.08em] block overflow-hidden whitespace-nowrap px-[0.1em] pb-[0.24em] pt-[0.08em]">
              {[...line].map((char, i) => (
                <motion.span key={i} custom={l * 4 + i} variants={reduced ? swap : rise} className="inline-block origin-bottom-left whitespace-pre">{char}</motion.span>
              ))}
            </span>
          ))}
        </motion.p>
      </AnimatePresence>
    </div>
  )
}

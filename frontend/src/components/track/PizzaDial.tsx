import { useEffect, useState } from 'react'
import { animate, AnimatePresence, motion } from 'framer-motion'
import { discFor, optimizedImage } from '../../lib/image'
import { EASE, prefersReducedMotion } from '../../lib/motion'
import { useSpin } from '../motion/useSpin'

const SLICES = 8
const PER_STEP = SLICES / 4
/** How far apart the slices sit until the pizza is whole, in % of the disc. */
const GAP = 1.6

/** Wedge i, clockwise from the top, so every step of the order is exactly a quarter. */
const wedges = Array.from({ length: SLICES }, (_, i) => {
  const mid = (i + 0.5) * (360 / SLICES)
  const half = 180 / SLICES + 0.35
  const point = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180
    return `${(50 + 72 * Math.cos(rad)).toFixed(2)}% ${(50 + 72 * Math.sin(rad)).toFixed(2)}%`
  }
  const rad = ((mid - 90) * Math.PI) / 180
  return { clip: `polygon(50% 50%, ${point(mid - half)}, ${point(mid)}, ${point(mid + half)})`, x: Math.cos(rad), y: Math.sin(rad) }
})

const CRUMBS = Array.from({ length: 18 }, (_, i) => {
  const rad = (i / 18) * 2 * Math.PI
  const reach = 56 + (i % 3) * 5
  return { x: Math.cos(rad) * reach, y: Math.sin(rad) * reach, size: 1.6 + (i % 3) * 0.7, colour: ['bg-mustard', 'bg-cream', 'bg-[#E2552B]'][i % 3] }
})

/** One short scatter of crumbs, for the two moments worth it: order in, food handed over. */
function Crumbs() {
  return CRUMBS.map((c, i) => (
    <motion.span
      key={i} className={`absolute rounded-full ${c.colour}`} style={{ width: `${c.size}%`, height: `${c.size}%` }}
      initial={{ left: '50%', top: '50%', opacity: 0 }}
      animate={{ left: `${50 + c.x}%`, top: `${50 + c.y}%`, opacity: [0, 1, 1, 0] }}
      transition={{ duration: 1.1, delay: 0.45 + (i % 4) * 0.04, ease: EASE, opacity: { duration: 1.1, delay: 0.45, times: [0, 0.1, 0.6, 1] } }}
    />
  ))
}

interface Props {
  image: string
  /** Quarters done, 0 to 4. */
  stage: number
  /** The stage to animate from on arrival, for an order that was placed a second ago. */
  from?: number
  cancelled?: boolean
  /** Keeps the empty table turning while we wait to hear about a payment. */
  waiting?: boolean
}

/**
 * The order as a pizza on a turntable. Every real change of status turns the
 * table once and drops in the next two slices. Otherwise it stands still, but
 * anyone waiting for their food is welcome to spin it.
 */
export default function PizzaDial({ image, stage, from = stage, cancelled, waiting }: Props) {
  const [step, setStep] = useState({ from, to: from })
  if (stage !== step.to) setStep({ from: step.to, to: stage })
  const forward = step.to > step.from
  const filled = step.to * PER_STEP
  const firstNew = step.from * PER_STEP
  const whole = step.to === 4

  // Comes to rest upright, so the quarters line up with the ring again.
  const { turn, handlers } = useSpin({ upright: true })

  useEffect(() => {
    if (!forward || prefersReducedMotion()) return
    const controls = animate(turn, [-360, 0], { duration: 1.9, ease: EASE })
    return () => controls.stop()
  }, [step, forward, turn])

  useEffect(() => {
    if (!waiting || prefersReducedMotion()) return
    const controls = animate(turn, [0, 360], { duration: 14, ease: 'linear', repeat: Infinity })
    return () => controls.stop()
  }, [waiting, turn])

  const disc = discFor(image)!
  // Crust-coloured until the photo arrives, so progress shows on a slow connection too.
  const photo = (
    <span className="absolute inset-0 block overflow-hidden rounded-full bg-[#B9782F]">
      {[160, 800].map((w) => <img key={w} src={optimizedImage(image, w)!} alt="" draggable={false} className="absolute max-w-none" style={{ ...disc, aspectRatio: '1' }} />)}
    </span>
  )

  return (
    <div
      aria-hidden data-stage={stage} {...handlers}
      className="relative aspect-square w-full cursor-grab touch-pan-y select-none rounded-full active:cursor-grabbing"
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" fill="none" strokeWidth={1.7} strokeLinecap="round">
        {[0, 1, 2, 3].map((q) => (
          <g key={q} transform={`rotate(${q * 90 + 3} 50 50)`}>
            <path d="M99 50 A49 49 0 0 1 50 99" pathLength={1} strokeDasharray="0.925 1" className="stroke-cream/25" />
            <motion.path
              d="M99 50 A49 49 0 0 1 50 99" className="stroke-mustard" initial={false}
              animate={{ pathLength: q < step.to ? 0.925 : 0, opacity: q < step.to ? 1 : 0 }}
              transition={{ duration: forward && q >= step.from ? 1.1 : 0.3, delay: forward && q >= step.from ? 0.35 : 0, ease: EASE, opacity: { duration: 0.01, delay: forward && q >= step.from ? 0.35 : 0 } }}
            />
          </g>
        ))}
      </svg>

      {/* Slices waiting to land are invisible but still there, over the buttons next to the dial. */}
      <div className="pointer-events-none absolute inset-[5.5%]">
        <div className="absolute inset-[3%] translate-y-[5%] rounded-full bg-black/45 blur-2xl" />
        <div className="absolute inset-0 rounded-full bg-black/35" />
        <motion.div className="absolute inset-0" style={{ rotate: turn }}>
          {/* What is still to come: the same pizza, faint. */}
          <div className={`absolute inset-0 grayscale ${cancelled ? 'opacity-35' : 'opacity-20'}`}>{photo}</div>
          {wedges.map((w, i) => {
            const on = i < filled
            const landing = forward && on && i >= firstNew
            const rest = whole ? 0 : GAP
            return (
              <motion.div
                key={i} className="absolute inset-0" initial={false}
                animate={{ x: `${w.x * (on ? rest : 42)}%`, y: `${w.y * (on ? rest : 42)}%`, opacity: on ? 1 : 0 }}
                transition={{ duration: landing ? 0.9 : 0.35, delay: landing ? 0.25 + (i - firstNew) * 0.16 : whole ? 0.9 : 0, ease: EASE, opacity: { duration: 0.25, delay: landing ? 0.25 + (i - firstNew) * 0.16 : 0 } }}
              >
                <div className="absolute inset-0" style={{ clipPath: w.clip }}>{photo}</div>
              </motion.div>
            )
          })}
        </motion.div>
      </div>

      {/* The page's own AnimatePresence skips first appearances on a fresh load; this one does not. */}
      <AnimatePresence>
        {forward && (step.from === 0 || whole) && !prefersReducedMotion() && <Crumbs key={step.to} />}
      </AnimatePresence>
    </div>
  )
}

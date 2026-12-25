import { useRef, type PointerEvent } from 'react'
import { motion, useTransform, type MotionValue } from 'framer-motion'
import { discFor, optimizedImage } from '../../lib/image'

const STUDS = 24
const STEP = 360 / STUDS
/** A finger that rested this long before letting go was not throwing. */
const REST_MS = 100

interface Props {
  /** Every pizza this spin can show, mounted together so a change never waits for a photo. */
  photos: { id: string; url: string }[]
  shownId: string
  turn: MotionValue<number>
  onGrab: () => void
  /** Degrees per second when it was let go, and whether it was turned at all. */
  onRelease: (speed: number, moved: boolean) => void
}

/** A round slate table with a pizza on it, to turn with a finger or a mouse. */
export default function PizzaWheel({ photos, shownId, turn, onGrab, onRelease }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const grab = useRef<{ angle: number; from: number; start: number; last: number; at: number; speed: number } | null>(null)
  // Each stud lifts the marker a little, and it falls back once the stud has passed.
  const flick = useTransform(turn, (t) => {
    const p = (((t % STEP) + STEP) % STEP) / STEP
    return p < 0.4 ? (p / 0.4) * 16 : p < 0.6 ? 16 * (1 - (p - 0.4) / 0.2) : 0
  })

  const angleOf = (e: PointerEvent) => {
    const r = el.current!.getBoundingClientRect()
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    turn.stop()
    onGrab()
    e.currentTarget.setPointerCapture(e.pointerId)
    const now = turn.get()
    grab.current = { angle: angleOf(e), from: now, start: now, last: now, at: e.timeStamp, speed: 0 }
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const g = grab.current
    if (!g) return
    const angle = angleOf(e)
    let delta = angle - g.angle
    if (delta > 180) delta -= 360
    if (delta < -180) delta += 360
    g.angle = angle
    g.from += delta
    const now = e.timeStamp
    const dt = Math.max(1, now - g.at)
    g.speed = 0.7 * g.speed + 0.3 * (((g.from - g.last) / dt) * 1000)
    g.last = g.from
    g.at = now
    turn.set(g.from)
  }

  function onPointerEnd(e: PointerEvent) {
    const g = grab.current
    grab.current = null
    if (g) onRelease(e.timeStamp - g.at > REST_MS ? 0 : g.speed, Math.abs(g.from - g.start) > 3)
  }

  return (
    <div className="relative">
      <div
        ref={el} aria-hidden
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}
        className="relative aspect-square w-full cursor-grab touch-pan-y select-none rounded-full shadow-[0_30px_60px_-20px_rgba(0,0,0,0.75)] active:cursor-grabbing"
      >
        <motion.div className="pointer-events-none absolute inset-0 rounded-full bg-(--color-slate) will-change-transform" style={{ rotate: turn }}>
          <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full">
            <circle cx="100" cy="100" r="98.500" fill="none" stroke="var(--color-cream)" strokeOpacity="0.16" />
            {Array.from({ length: STUDS }, (_, i) => (
              <circle key={i} cx="100" cy="5.500" r={i % 6 ? 1.1 : 1.9} fill="var(--color-mustard)" transform={`rotate(${i * STEP} 100 100)`} />
            ))}
          </svg>
          {photos.map((p) => (
            <div key={p.id} data-pizza={p.id === shownId || undefined} className={`absolute inset-[6.5%] overflow-hidden rounded-full transition-opacity duration-150 ${p.id === shownId ? 'z-10' : 'opacity-0 delay-150'}`}>
              <img src={optimizedImage(p.url, 800)!} alt="" draggable={false} decoding="async" className="absolute max-w-none" style={{ ...discFor(p.url), aspectRatio: '1' }} />
            </div>
          ))}
        </motion.div>
      </div>
      <motion.svg aria-hidden viewBox="0 0 24 34" className="pointer-events-none absolute -top-[2.5%] left-[47.5%] z-10 w-[5%] origin-top drop-shadow-[0_3px_4px_rgba(0,0,0,0.5)]" style={{ rotate: flick }}>
        <path d="M4 1h16a3 3 0 0 1 2.900 3.700L14 31a2 2 0 0 1-4 0L1.100 4.700A3 3 0 0 1 4 1z" fill="var(--color-mustard)" />
      </motion.svg>
    </div>
  )
}

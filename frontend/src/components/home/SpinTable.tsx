import { useRef, useState } from 'react'
import { animate, AnimatePresence, motion, useInView, useMotionValue, useMotionValueEvent } from 'framer-motion'
import { EASE, SPRING, useReducedMotion } from '../../lib/motion'
import { formatPKR } from '../../lib/pricing'
import type { MenuItem } from '../../types'
import { PlusIcon } from '../icons'
import PizzaWheel from './PizzaWheel'
import { useReveal } from './useReveal'

/** Degrees per second. */
const PUSH = 1900
const THROW = 220
const TOP = 2400
/** Above this the pizza keeps changing. Below it you can tell what is on the table. */
const BLUR = 320
/** Slow enough to read: say what it is. The last few degrees turn on their own. */
const CALM = 60
const GLIDE_S = 0.75
/** At most about three a second, which is safe for people who react to flashing. */
const CHANGE_MS = 330

/** Slows down like a real turntable: it starts at exactly the speed it was thrown at. */
const coast = (t: number) => 1 - Math.exp(-6 * t)

function shuffled<T>(list: T[]) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** The pizza on the table, a few to pass by, and last the one it will stop on. Never the same one again. */
const deal = (pizzas: MenuItem[], now: string) => [now, ...shuffled(pizzas.filter((p) => p.available && p.id !== now)).slice(0, 5).map((p) => p.id)]

interface Props {
  pizzas: MenuItem[]
  onAdd: (dish: MenuItem, photo: HTMLElement | null) => void
}

/** For anyone who cannot decide: spin the table and it picks a pizza from the menu. */
export default function SpinTable({ pizzas, onAdd }: Props) {
  const section = useRef<HTMLElement>(null)
  const near = useInView(section, { margin: '400px 0px', once: true })
  const { waiting } = useReveal(section)
  const reduced = useReducedMotion()
  const turn = useMotionValue(0)
  const [deck, setDeck] = useState(() => deal(pizzas, pizzas[0].id))
  const [shownId, setShownId] = useState(deck[0])
  const [phase, setPhase] = useState<'ready' | 'spinning' | 'done'>('ready')
  const run = useRef<{ blurUntil: number; calmAt: number; changeAt: number; step: number } | null>(null)
  const caught = useRef(false)

  const byId = (id: string) => pizzas.find((p) => p.id === id)
  const result = phase === 'done' ? byId(shownId) : undefined

  function land(id: string) {
    run.current = null
    setShownId(id)
    setPhase('done')
    // Deal the next hand now, so its photos are here before anyone spins again.
    setDeck(deal(pizzas, id))
  }

  function spin(speed: number) {
    const target = deck.at(-1)!
    if (reduced) return land(target)
    const v = Math.sign(speed) * Math.min(TOP, Math.max(1100, Math.abs(speed)))
    const now = performance.now()
    const when = (at: number) => now + GLIDE_S * Math.log(Math.abs(v) / at) * 1000
    run.current = { blurUntil: when(BLUR), calmAt: when(CALM), changeAt: now + 160, step: 0 }
    setPhase('spinning')
    animate(turn, turn.get() + v * GLIDE_S, { duration: GLIDE_S * 6, ease: coast })
  }

  useMotionValueEvent(turn, 'change', () => {
    const r = run.current
    if (!r) return
    const now = performance.now()
    if (now >= r.calmAt) land(deck.at(-1)!)
    else if (now >= r.blurUntil) setShownId(deck.at(-1)!)
    else if (now >= r.changeAt) {
      r.changeAt = now + CHANGE_MS
      const passing = deck.slice(1, -1)
      if (passing.length) setShownId(passing[r.step++ % passing.length])
    }
  })

  function onGrab() {
    caught.current = run.current !== null
    run.current = null
  }

  function onRelease(speed: number, moved: boolean) {
    // Stopped by hand: what you see is what you get, unless it had not changed yet.
    if (caught.current && Math.abs(speed) < THROW) return land(shownId === deck[0] ? deck.at(-1)! : shownId)
    if (Math.abs(speed) >= THROW) spin(speed)
    else if (!moved) spin(PUSH)
    else if (!reduced) animate(turn, turn.get() + speed * GLIDE_S, { duration: GLIDE_S * 6, ease: coast })
  }

  return (
    <section ref={section} aria-labelledby="spin-heading" className="relative overflow-hidden rounded-[28px] bg-tile text-cream">
      <div className="grid items-center gap-x-10 px-5 pb-7 pt-9 sm:px-10 md:grid-cols-[1fr_minmax(0,27rem)] md:py-12 lg:grid-cols-[1fr_minmax(0,31rem)] lg:px-16">
        <div className="md:self-end">
          <h2 id="spin-heading" className="font-display text-[min(2.5rem,10vw)] sm:text-6xl lg:text-7xl">Can’t decide? <span className="block">Spin the table.</span></h2>
        </div>
        <motion.div
          className="mx-auto my-7 w-full max-w-[22rem] md:col-start-2 md:row-span-2 md:row-start-1 md:my-0 md:max-w-none"
          initial={false} animate={waiting ? { rotate: -70, scale: 0.8 } : { rotate: 0, scale: 1 }} transition={{ duration: waiting ? 0 : 1.3, ease: EASE }}
        >
          <PizzaWheel photos={(near ? deck : [shownId]).flatMap((id) => { const p = byId(id); return p?.imageUrl ? [{ id, url: p.imageUrl }] : [] })} shownId={shownId} turn={turn} onGrab={onGrab} onRelease={onRelease} />
        </motion.div>

        <div className="md:self-start md:pt-7">
          {/* Tall enough for the longest name, so the button never moves. */}
          <div className="grid min-h-[7.5rem] items-center *:[grid-area:1/1]">
            <AnimatePresence initial={false}>
              {result ? (
                <motion.div key={result.id} className="flex items-center justify-between gap-4 md:justify-start md:gap-7" exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                  <div className="min-w-0">
                    <motion.p initial={reduced ? false : { opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={SPRING} className="font-display text-[1.9rem] leading-[1.05]! text-mustard text-balance sm:text-4xl">{result.name}</motion.p>
                    <motion.p initial={reduced ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: 0.07 }} className="mt-1.5 text-xl font-bold">{result.available ? formatPKR(result.price) : 'Sold out today'}</motion.p>
                  </div>
                  {result.available && (
                    <motion.button
                      type="button" initial={reduced ? false : { opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.14 }} whileTap={{ scale: 0.92 }}
                      onClick={() => onAdd(result, section.current?.querySelector<HTMLElement>('[data-pizza]') ?? null)} aria-label={`Add ${result.name} to your order`}
                      className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-cream pl-4 pr-5 text-[17px] font-bold text-[#2A0812] transition-colors hover:bg-white"
                    >
                      <PlusIcon className="h-6 w-6" />Add
                    </motion.button>
                  )}
                </motion.div>
              ) : (
                <motion.p key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="max-w-[26ch] text-lg text-cream/90 sm:text-xl">
                  {phase === 'spinning' ? 'Round it goes. Catch it if you see one you like.' : 'Give the pizza a flick, or press the button, and we’ll pick one for you.'}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
          <button type="button" onClick={() => { if (!run.current) spin(PUSH) }} className="btn mt-4 w-full bg-mustard text-lg text-[#2A0812] hover:bg-[#F6C658] sm:w-auto sm:px-8">{phase === 'ready' ? 'Spin the table' : 'Spin again'}</button>
          <p role="status" className="sr-only">{result && `The table stopped on ${result.name}, ${result.available ? formatPKR(result.price) : 'sold out today'}.`}</p>
        </div>
      </div>
    </section>
  )
}

import { useEffect, useEffectEvent, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent } from 'react'
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion'
import { Link } from 'react-router-dom'
import { brand, signatureDishes } from '../../config/brand'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { useStoreSettings } from '../../hooks/useStoreSettings'
import { useIntroDone } from '../../lib/intro'
import { EASE, SPRING_SOFT, useReducedMotion } from '../../lib/motion'
import { useTopSheet } from '../../lib/openSheets'
import { formatPKR } from '../../lib/pricing'
import type { MenuItem } from '../../types'
import DishPhoto from '../DishPhoto'
import { PlusIcon } from '../icons'
import NumberTicker from '../motion/NumberTicker'
import DishName from './DishName'
import Embers from './Embers'
import HeroPicker from './HeroPicker'
import HeroSlides, { type Shown } from './HeroSlides'
import { photoReady, SIDE_BY_SIDE, stagePhoto, usePageVisible } from './heroStage'

const SECONDS = 6.5
const SWIPE_PX = 44
const COUNT = signatureDishes.length

interface Props {
  dishes: MenuItem[]
  onAdd: (dish: MenuItem, photo: HTMLElement | null) => void
  onOrder: () => void
}

/** The counter: four signature dishes on black slate, one at a time. The menu slides up over it. */
export default function Hero({ dishes, onAdd, onOrder }: Props) {
  const section = useRef<HTMLElement>(null)
  const plate = useRef<HTMLDivElement>(null)
  const thumbs = useRef<HTMLDivElement>(null)
  const flyer = useRef<HTMLDivElement>(null)
  const introDone = useIntroDone()
  const reduced = useReducedMotion()
  const side = useMediaQuery(SIDE_BY_SIDE)
  const visible = usePageVisible()
  const sheet = useTopSheet()
  const settings = useStoreSettings()

  // The thumbnail answers a tap at once. The stage follows as soon as the photo is here.
  const [picked, setPicked] = useState(0)
  const [shown, setShown] = useState<Shown>({ id: 0, index: 0, from: { x: window.innerWidth / 4, y: window.innerHeight / 3, radius: 0, reach: Math.hypot(window.innerWidth, window.innerHeight) } })
  const [settled, setSettled] = useState(false)
  const [food, setFood] = useState<'waiting' | 'served' | 'failed'>('waiting')
  const [stopped, setStopped] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [covered, setCovered] = useState(() => window.scrollY > window.innerHeight * 0.8)

  const current = signatureDishes[shown.index]
  const dish = dishes.find((d) => d.name === current.name)
  const watching = introDone && !reduced && !covered && visible && !sheet
  const moving = watching && !stopped
  // No steam and no countdown over an empty plate.
  const playing = moving && food !== 'waiting' && !hovered && !focused

  const progress = useMotionValue(0)
  const full = useMotionValue(1)
  const latest = useRef(0)

  async function go(to: number, thumb?: HTMLElement) {
    const next = (to + COUNT) % COUNT
    if (next === picked) return
    const turn = ++latest.current
    setPicked(next)
    await photoReady(stagePhoto(signatureDishes[next], side))
    const area = plate.current?.getBoundingClientRect()
    const stage = section.current?.getBoundingClientRect()
    if (turn !== latest.current || !area || !stage) return
    const start = thumb?.getBoundingClientRect()
    const x = start ? start.left + start.width / 2 : area.left + area.width * (side ? 0.6 : 0.5)
    const y = start ? start.top + start.height / 2 : area.top + area.height / 2
    progress.set(0)
    setShown((s) => ({
      id: s.id + 1, index: next,
      from: {
        x: x - area.left, y: y - area.top, radius: start ? start.width / 2 - 5 : 0,
        reach: Math.hypot(Math.max(x - stage.left, stage.right - x), Math.max(y - stage.top, stage.bottom - y)),
      },
    }))
  }

  const advance = useEffectEvent(() => { go(picked + 1) })
  useEffect(() => {
    if (!playing) return
    const run = animate(progress, 1, { duration: SECONDS * (1 - progress.get()), ease: 'linear', onComplete: () => advance() })
    return () => run.stop()
  }, [playing, shown.id, progress])

  // Fetch the next photo once this one has settled, so the change never waits on the network.
  const reach = (index: number) => { new Image().src = stagePhoto(signatureDishes[index], side) }
  const reachNext = useEffectEvent(() => { reach((shown.index + 1) % COUNT) })
  useEffect(() => {
    if (!introDone || covered) return
    const t = setTimeout(() => { reachNext(); setSettled(true) }, 1800)
    return () => clearTimeout(t)
  }, [introDone, covered, shown.id])

  // The stage is sticky, so measure the page itself: 0 at the top, 1 once the menu covers it.
  const { scrollY } = useScroll()
  const scrolled = useTransform(scrollY, (y) => Math.min(1, y / (section.current?.offsetHeight || 1)))
  const dim = useTransform(scrolled, [0, 1], reduced ? [1, 1] : [1, 0.25])
  const grow = useTransform(scrolled, [0, 1], reduced ? [1, 1] : [1, 1.12])
  const wordsY = useTransform(scrolled, [0, 1], reduced ? [0, 0] : [0, -90])
  const wordsFade = useTransform(scrolled, [0, 0.75], reduced ? [1, 1] : [1, 0])
  useMotionValueEvent(scrollY, 'change', (y) => setCovered(y > (section.current?.offsetHeight ?? 800) * 0.85))

  // Food, words and sparks each follow the pointer at their own depth.
  const pointerX = useSpring(0, { stiffness: 60, damping: 18 })
  const pointerY = useSpring(0, { stiffness: 60, damping: 18 })
  const drag = useMotionValue(0)
  const foodX = useTransform(() => pointerX.get() * -9 + drag.get() * 0.35)
  const foodY = useTransform(() => pointerY.get() * -9)
  const nameX = useTransform(() => pointerX.get() * 9)
  const nameY = useTransform(() => pointerY.get() * 5)
  const airX = useTransform(() => pointerX.get() * -30)
  const airY = useTransform(() => pointerY.get() * -20)

  const swipe = useRef<{ x: number; y: number } | null>(null)

  function onPointerMove(e: PointerEvent) {
    if (e.pointerType === 'mouse') {
      if (reduced) return
      pointerX.set((e.clientX / window.innerWidth) * 2 - 1)
      pointerY.set((e.clientY / window.innerHeight) * 2 - 1)
    } else if (swipe.current && !reduced) {
      drag.set(e.clientX - swipe.current.x)
    }
  }

  function onPointerUp(e: PointerEvent) {
    const from = swipe.current
    swipe.current = null
    animate(drag, 0, SPRING_SOFT)
    if (!from) return
    const dx = e.clientX - from.x
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - from.y) * 1.4) go(picked + (dx < 0 ? 1 : -1))
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const next = (picked + (e.key === 'ArrowRight' ? 1 : -1) + COUNT) % COUNT
    go(next)
    if (thumbs.current?.contains(document.activeElement)) thumbs.current.querySelectorAll('button')[next].focus()
  }

  // A click leaves focus behind too, and that must not freeze the show.
  function onFocus(e: FocusEvent) {
    const byKeyboard = e.target.matches(':focus-visible')
    setFocused(byKeyboard)
    // Sticky, so the browser thinks it is in view even when the menu lies on top of it.
    if (byKeyboard && covered) window.scrollTo({ top: 0 })
  }
  const onBlur = (e: FocusEvent) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false) }
  const hover = {
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType === 'mouse') setHovered(true) },
    onPointerLeave: () => setHovered(false),
  }

  const enter = (delay: number) => ({
    initial: reduced ? false as const : { opacity: 0, y: 18 },
    animate: { opacity: introDone ? 1 : 0, y: introDone ? 0 : 18 },
    transition: { duration: 0.8, delay, ease: EASE },
  })

  return (
    <section
      ref={section} aria-roledescription="carousel" aria-label="Our signature dishes"
      className="hero-stage flex touch-pan-y flex-col overflow-clip bg-(--color-slate) text-cream [--color-accent-fg:var(--color-mustard)]"
      onKeyDown={onKeyDown} onFocus={onFocus} onBlur={onBlur}
      onPointerDown={(e) => { if (e.pointerType !== 'mouse') swipe.current = { x: e.clientX, y: e.clientY } }}
      onPointerMove={onPointerMove} onPointerUp={onPointerUp}
      onPointerCancel={() => { swipe.current = null; animate(drag, 0, SPRING_SOFT) }}
    >
      <motion.div
        ref={plate} aria-hidden style={{ opacity: dim, scale: grow }}
        className="relative isolate mt-16 min-h-0 flex-1 will-change-transform [container-type:size] side:absolute side:bottom-8 side:right-0 side:top-14 side:mt-0 side:w-[58%]"
      >
        <HeroSlides shown={shown} side={side} play={introDone} moving={moving} onFood={(served) => setFood(served ? 'served' : 'failed')} x={foodX} y={foodY} />
        {!reduced && (
          <motion.div className="absolute inset-0 z-[9999]" style={{ x: airX, y: airY }}>
            <Embers air={current.air} active={moving && food === 'served'} />
          </motion.div>
        )}
        {/* The copy that flies to the cart. Same file as the card in the menu, so it is fetched once. */}
        <div ref={flyer} className="pointer-events-none absolute left-1/2 top-1/2 h-[min(60cqh,60cqw)] w-[min(60cqh,60cqw)] -translate-x-1/2 -translate-y-1/2 opacity-0">
          {settled && dish && <DishPhoto url={dish.imageUrl} alt="" size={330} shape="disc" eager />}
        </div>
      </motion.div>

      <motion.div style={{ y: wordsY, opacity: wordsFade }} className="relative z-10 mx-auto w-full max-w-[1440px] px-4 will-change-transform pb-[calc(2rem+10px)] sm:px-8 side:flex side:h-full side:items-end side:pb-[calc(2rem+4svh)] side:pt-16 low:items-center low:pb-9">
        <div
          {...hover}
          className="grid grid-cols-1 gap-y-3 [grid-template-areas:'name'_'buy'_'head'_'go'_'pick'] squat:grid-cols-[1fr_auto] squat:gap-x-2 squat:gap-y-2.5 squat:[grid-template-areas:'name_buy'_'head_head'_'go_go'_'pick_pick'] side:w-fit side:grid-cols-[auto] side:gap-y-[min(1.5rem,2.6svh)] low:grid-cols-[auto_1fr] low:gap-x-3 low:gap-y-2 low:[grid-template-areas:'name_name'_'buy_go'_'head_head'_'pick_pick']"
        >
          <div role="group" aria-roledescription="slide" aria-label={`${shown.index + 1} of ${COUNT}`} aria-live={playing ? 'off' : 'polite'} className="contents">
            <motion.div style={{ x: nameX, y: nameY }} className="[grid-area:name]">
              <DishName lines={current.lines} play={introDone} className="font-display leading-[0.98]! text-[min(12.4vw,4.6rem)] md:text-[min(12vw,6.5rem)] squat:text-[min((100vw-9rem)/7,3rem)] side:text-[min(6.1vw*var(--fit),15svh,6.9rem*var(--fit),max(2.4rem,43svh-12.6rem))]" />
            </motion.div>
            <motion.div {...enter(0.45)} className="flex items-center justify-between gap-4 [grid-area:buy] squat:flex-col squat:items-end squat:justify-end squat:gap-1.5 sm:justify-start sm:gap-6 low:gap-3!">
              <p className="whitespace-nowrap text-2xl font-extrabold squat:text-lg side:text-[2rem] low:text-xl">
                {dish ? (dish.available ? <NumberTicker value={dish.price} format={formatPKR} /> : 'Sold out today') : `${settings.etaMinMinutes} to ${settings.etaMaxMinutes} min`}
              </p>
              {dish?.available && (
                <motion.button
                  type="button" whileTap={{ scale: 0.92 }} aria-label={`Add ${dish.name} to your order`}
                  onClick={() => onAdd(dish, flyer.current?.querySelector<HTMLElement>('div') ?? thumbs.current?.querySelector<HTMLElement>('[aria-current] div') ?? null)}
                  className="flex h-12 items-center gap-2 rounded-full bg-cream pl-4 pr-5 text-[17px] font-bold text-[#2A0812] transition-colors hover:bg-white low:h-11"
                >
                  <PlusIcon className="h-6 w-6" />Add
                </motion.button>
              )}
            </motion.div>
          </div>

          <motion.h1 {...enter(0.55)} className="font-semibold leading-snug text-cream/90 text-balance [grid-area:head] squat:max-w-[15rem] side:max-w-[24ch] side:text-[1.4rem] low:max-w-none low:text-[15px]">{brand.headline}</motion.h1>

          <motion.div {...enter(0.65)} className="flex gap-2.5 [grid-area:go] max-md:in-data-cart-bar:pr-24">
            <button type="button" onClick={onOrder} className="btn flex-1 whitespace-nowrap bg-mustard px-4! sm:flex-none sm:px-10! text-lg text-[#2A0812] hover:bg-[#F6C658] side:flex-none side:px-8! low:min-h-11 low:px-4! low:text-base">Order now</button>
            <Link to="/orders" className="btn whitespace-nowrap border-[1.5px] border-cream/45 px-4! hover:bg-cream/10 side:px-6! low:hidden">Track order</Link>
          </motion.div>

          <motion.div {...enter(0.75)} className="-ml-2.5 flex items-center gap-0.5 [grid-area:pick] side:mt-[min(1.5rem,2svh)] low:mt-0">
            {/* First in the tab order, before the things that move. */}
            {!reduced && (
              <button type="button" onClick={() => setStopped((s) => !s)} aria-label={stopped ? 'Play the slideshow' : 'Pause the slideshow'} className="icon-btn [@media(hover:hover)]:hover:bg-cream/10!">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.svg key={String(stopped)} viewBox="0 0 24 24" aria-hidden className="h-5 w-5" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ duration: 0.12 }}>
                    <path fill="currentColor" d={stopped ? 'M8 5.5v13a1 1 0 0 0 1.500.900l10.500-6.500a1 1 0 0 0 0-1.800L9.500 4.600A1 1 0 0 0 8 5.500z' : 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z'} />
                  </motion.svg>
                </AnimatePresence>
              </button>
            )}
            <HeroPicker ref={thumbs} picked={picked} progress={stopped || reduced ? full : progress} onPick={go} onReach={reach} />
          </motion.div>
        </div>
      </motion.div>
    </section>
  )
}

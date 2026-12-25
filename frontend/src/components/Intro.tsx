import { lazy, Suspense, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import badgeUrl from './lanyard/badge.glb'
import CardBoundary from './lanyard/CardBoundary'
import LanyardFlat from './lanyard/LanyardFlat'
import { drawWelcomeCard, type CardArt } from './lanyard/cardArt'
import { LanyardSim } from './lanyard/sim'
import { viewHeight } from './lanyard/view'
import { photoReady, SIDE_BY_SIDE, stagePhoto } from './home/heroStage'
import { brand, signatureDishes } from '../config/brand'
import { finishIntro, PLAY_INTRO } from '../lib/intro'
import { deviceAsksForLessMotion, setReducedMotion } from '../lib/motion'
import './Intro.css'

// The 3D is a download of its own. Start on it at once, alongside the rest of the app.
const loadScene = () => import('./lanyard/LanyardScene')
const LanyardScene = lazy(loadScene)
if (PLAY_INTRO) {
  loadScene().catch(() => {})
  fetch(badgeUrl).catch(() => {})
}

/** 3D not ready by now? The same card drops without it. */
const WAIT_MS = 5000
/** From letting go of the card to lifting the curtain. */
const SHOW_MS = 3200
/** Whatever happens, the site opens. Later than the card can take on a slow connection (PARTS_MS in cardArt.ts). */
const LIMIT_MS = 12000
const EXIT_MS = 850

const CAMERA = 18
const ANCHOR_Y = 4
const WIDE = '(min-width: 1024px), (min-width: 640px) and (orientation: landscape)'

/** Where the strap hangs from: over the middle on a phone, left of the name on anything wide. */
function stage() {
  const { innerWidth: w, innerHeight: h } = window
  const wide = window.matchMedia(WIDE).matches
  if (!wide) return { wide, x: 0, swing: 0.1 }
  const unit = h / viewHeight(CAMERA)
  const halfName = 2.15 * Math.min(0.084 * w, 0.22 * h)
  const edge = w / 2 / unit
  const x = Math.min(halfName / unit + 1.45, edge - 1.1)
  // Swing as far as there is room to the left, and stay on screen.
  return { wide, x: -x, swing: Math.max(0.35, Math.min(0.8, (edge - x) / 2.5)) }
}

function hang() {
  const { x, swing } = stage()
  return new LanyardSim({ x, y: ANCHOR_Y, length: 3, swing })
}

/** Carries the big name to the small one in the header. */
function flyHome(title: HTMLElement) {
  const goal = document.querySelector<HTMLElement>('[data-brand-name]')
  const to = goal?.getBoundingClientRect()
  if (!goal || !to?.width) return false
  const from = title.getBoundingClientRect()
  const scale = to.width / from.width
  // Line up the middles: the two sit on different line heights.
  const x = to.left - from.left
  const y = to.top + to.height / 2 - (from.top + (from.height * scale) / 2)
  title.animate(
    [{ transform: 'none' }, { transform: `translate(${x}px, ${y}px) scale(${scale})` }],
    { duration: EXIT_MS - 60, easing: 'cubic-bezier(0.7, 0, 0.16, 1)', fill: 'forwards' },
  )
  // It has the curtain behind it until the very end, and only then the page.
  const color = getComputedStyle(title).color
  title.animate(
    [{ color }, { color, offset: 0.72 }, { color: getComputedStyle(goal).color }],
    { duration: EXIT_MS - 60, fill: 'forwards' },
  )
  return true
}

function Opening({ onGone }: { onGone: () => void }) {
  const [sim] = useState(hang)
  const [art, setArt] = useState<CardArt | null>(null)
  const [flat, setFlat] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [landed, setLanded] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const curtain = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLParagraphElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)

  // The stand-in from index.html has done its job.
  useLayoutEffect(() => document.getElementById('boot')?.remove(), [])

  useEffect(() => {
    let current = true
    drawWelcomeCard().then((drawn) => { if (current) setArt(drawn) })
    const move = () => sim.anchorAt(stage().x)
    window.addEventListener('resize', move)
    return () => {
      current = false
      window.removeEventListener('resize', move)
    }
  }, [sim])

  const leave = () => {
    if (leaving) return
    setLeaving(true)
    sim.leave()
    // The page starts moving in while the curtain is still going up.
    finishIntro()
    if (!flyHome(title.current!)) curtain.current!.append(title.current!.parentElement!)
    bar.current!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' })
    // It is out of sight by then, unless the device is a slow one.
    layer.current?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 600, fill: 'forwards' })
    const lift = curtain.current!.animate(
      [{ transform: 'none' }, { transform: 'translateY(-115%)' }],
      { duration: EXIT_MS - 130, delay: 130, easing: 'cubic-bezier(0.7, 0, 0.2, 1)', fill: 'forwards' },
    )
    lift.finished.then(onGone, onGone)
  }
  const timeUp = useEffectEvent(leave)

  const stopMoving = (e: MouseEvent) => {
    e.stopPropagation()
    setReducedMotion(true)
    finishIntro()
    onGone()
  }

  // Opened in a background tab? It waits for its audience.
  useEffect(() => {
    let timers: number[] = []
    let current = true
    // The curtain should go up on food, not on an empty plate. photoReady() gives up on a photo that is really slow.
    const lift = async () => {
      await photoReady(stagePhoto(signatureDishes[0], window.matchMedia(SIDE_BY_SIDE).matches))
      if (current) timeUp()
    }
    const plan = () => {
      timers.forEach(clearTimeout)
      timers = []
      if (document.hidden) return
      if (playing) timers.push(window.setTimeout(lift, SHOW_MS))
      else timers.push(window.setTimeout(() => setFlat(true), WAIT_MS), window.setTimeout(() => timeUp(), LIMIT_MS))
    }
    plan()
    document.addEventListener('visibilitychange', plan)
    return () => {
      current = false
      timers.forEach(clearTimeout)
      document.removeEventListener('visibilitychange', plan)
    }
  }, [playing])

  useEffect(() => {
    const skip = (e: Event) => {
      if (e instanceof KeyboardEvent && (e.ctrlKey || e.metaKey || e.altKey)) return
      timeUp()
    }
    const wind = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') sim.nudge(Math.max(-0.5, Math.min(0.5, e.movementX * 0.025)))
    }
    window.addEventListener('wheel', skip, { passive: true })
    window.addEventListener('keydown', skip)
    window.addEventListener('pointermove', wind)
    return () => {
      window.removeEventListener('wheel', skip)
      window.removeEventListener('keydown', skip)
      window.removeEventListener('pointermove', wind)
    }
  }, [sim])

  const card = {
    art: art!, sim, distance: CAMERA, onReady: () => setPlaying(true), onLand: () => setLanded(true),
  }

  return (
    <div className="intro fixed inset-0 z-[100] h-dvh touch-none select-none overflow-hidden" onClick={leave}>
      <div ref={curtain} className="intro-curtain absolute inset-0 will-change-transform">
        <div className="absolute inset-0 overflow-hidden">
          <span aria-hidden className="intro-lamp" data-on={(landed && !leaving) || undefined} />
        </div>
      </div>
      <div className="intro-block pointer-events-none">
        <p ref={title} className="intro-title" data-thump={landed || undefined} aria-label={brand.name}>
          {[...brand.name].map((letter, i) => (
            <span key={i} aria-hidden style={{ '--i': i, '--from': stage().wide ? i : Math.abs(i - brand.name.length / 2) } as CSSProperties}>
              <span>{letter === ' ' ? '\u00a0' : letter}</span>
            </span>
          ))}
        </p>
        <div ref={bar} className="intro-bar" style={{ '--show': `${SHOW_MS}ms` } as CSSProperties}>
          <i key={playing ? 'playing' : 'waiting'} data-state={playing ? 'playing' : 'waiting'} />
        </div>
      </div>
      {/* In front of the name, so the card and its shadow pass over it. */}
      {art && (
        <div ref={layer} aria-hidden className="pointer-events-none absolute inset-0">
          {flat ? <LanyardFlat {...card} /> : (
            <CardBoundary onError={() => setFlat(true)}>
              <Suspense fallback={null}><LanyardScene {...card} onSlow={() => setFlat(true)} onError={() => setFlat(true)} /></Suspense>
            </CardBoundary>
          )}
        </div>
      )}
      {!leaving && (
        <div className="absolute right-5 top-[calc(1.25rem+env(safe-area-inset-top))] flex gap-2 text-sm font-bold text-text *:h-11 *:rounded-full *:border-[1.5px] *:border-text/30 *:px-5 *:hover:bg-text/10">
          {deviceAsksForLessMotion() && <button type="button" onClick={stopMoving}>No animations</button>}
          <button type="button">Skip</button>
        </div>
      )}
    </div>
  )
}

export default function Intro() {
  const [gone, setGone] = useState(!PLAY_INTRO)
  return gone ? null : <Opening onGone={() => setGone(true)} />
}

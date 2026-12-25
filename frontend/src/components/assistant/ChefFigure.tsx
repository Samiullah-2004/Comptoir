import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type Ref } from 'react'
import counterStill from './chef/counter.webp'
import cornerStill from './chef/corner.webp'
import { FEET, VIEW } from './chef/framing'
import type { Act, ChefStage, Place } from './chef/stage'
import { useReducedMotion } from '../../lib/motion'

export interface ChefHandle {
  play: (act: Act) => void
  look: (x: number, y: number) => void
}

interface Props {
  ref?: Ref<ChefHandle>
  place: Place
  /** Pixels per unit of the model. */
  unit: number
  active: boolean
  thinking: boolean
  ducking: boolean
  /** He is really there now, or never will be. */
  onReady: (live: boolean) => void
}

interface Device { deviceMemory?: number; connection?: { saveData?: boolean } }

/** A second is a long time to a phone that is already struggling. */
function canPerform() {
  const { deviceMemory = 8, connection, hardwareConcurrency = 8 } = navigator as Navigator & Device
  return hardwareConcurrency > 2 && deviceMemory > 2 && !connection?.saveData
}

/** The chef himself: a still picture until the live one is ready to take over in the same pose. */
export default function ChefFigure({ ref, place, unit, active, thinking, ducking, onReady }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<ChefStage | null>(null)
  const [live, setLive] = useState(false)
  const reduced = useReducedMotion()
  const ready = useEffectEvent(onReady)
  const startPlace = useEffectEvent(() => place)
  const size = { width: Math.round(VIEW.width * unit), height: Math.round(VIEW.height * unit) }
  const sync = useEffectEvent(() => {
    const s = stage.current
    if (!s) return
    s.resize(size.width, size.height)
    s.goTo(place)
    s.think(thinking)
    s.duck(ducking)
    s.setActive(active)
  })

  useEffect(() => {
    if (reduced || !canPerform()) {
      ready(false)
      return
    }
    let cancelled = false
    function giveUp() {
      stage.current?.dispose()
      stage.current = null
      setLive(false)
      ready(false)
    }
    // Building him takes a moment, so not while the page is still busy. Nobody notices: the picture is there.
    const quiet = new Promise<void>((resolve) => {
      if ('requestIdleCallback' in window) window.requestIdleCallback(() => resolve(), { timeout: 2500 })
      else setTimeout(resolve, 800)
    })
    Promise.all([import('./chef/stage'), quiet]).then(async ([{ createStage }]) => {
      if (cancelled || !canvas.current) return
      const built = await createStage(canvas.current, {
        place: startPlace(),
        onFirstFrame: () => { setLive(true); ready(true) },
        onGiveUp: giveUp,
      })
      if (cancelled) return built.dispose()
      stage.current = built
      sync()
    }).catch(() => { if (!cancelled) giveUp() })
    return () => {
      cancelled = true
      stage.current?.dispose()
      stage.current = null
      setLive(false)
    }
  }, [reduced])

  useEffect(() => { stage.current?.goTo(place) }, [place])
  useEffect(() => { stage.current?.think(thinking) }, [thinking])
  useEffect(() => { stage.current?.duck(ducking) }, [ducking])
  useEffect(() => { stage.current?.setActive(active) }, [active])
  useEffect(() => { stage.current?.resize(size.width, size.height) }, [size.width, size.height])

  // His eyes follow the pointer, and any sign of life wakes him up.
  useEffect(() => {
    if (!live) return
    let waiting = false
    function onPointer(e: PointerEvent) {
      if (waiting) return
      waiting = true
      requestAnimationFrame(() => {
        waiting = false
        const box = canvas.current?.getBoundingClientRect()
        if (!box || !stage.current) return
        const dx = e.clientX - (box.left + box.width / 2)
        const dy = e.clientY - (box.top + box.height * 0.42)
        stage.current.look(dx / (Math.abs(dx) * 0.6 + 160), dy / (Math.abs(dy) * 0.6 + 160))
        stage.current.wake()
      })
    }
    const wake = () => stage.current?.wake()
    const touch = window.matchMedia('(pointer: coarse)').matches
    const onScroll = () => { if (touch) stage.current?.hold(); wake() }
    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('pointerdown', onPointer, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('keydown', wake)
    return () => {
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('keydown', wake)
    }
  }, [live])

  useImperativeHandle(ref, () => ({
    play: (act) => stage.current?.play(act),
    look: (x, y) => stage.current?.look(x, y),
  }), [])

  const still = 'absolute inset-0 h-full w-full max-w-none select-none transition-opacity duration-200'
  return (
    <span
      aria-hidden className="pointer-events-none absolute left-1/2 block"
      style={{ ...size, marginLeft: -size.width / 2, bottom: -FEET * size.height }}
    >
      <img src={cornerStill} alt="" draggable={false} className={`${still} ${!live && place === 'corner' ? '' : 'opacity-0'}`} />
      <img src={counterStill} alt="" draggable={false} className={`${still} ${!live && place === 'counter' && !ducking ? '' : 'opacity-0'}`} />
      <canvas ref={canvas} className={`absolute inset-0 h-full w-full ${live ? '' : 'opacity-0'}`} />
    </span>
  )
}

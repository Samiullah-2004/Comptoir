import { useRef, type PointerEvent } from 'react'
import { animate, useMotionValue, type MotionValue } from 'framer-motion'
import { prefersReducedMotion } from '../../lib/motion'

interface Options {
  /** Come to rest upright instead of wherever it stops. */
  upright?: boolean
  onGrab?: () => void
}

/** Lets someone grab a round thing, turn it and send it spinning. Vertical swipes still scroll. */
export function useSpin({ upright, onGrab }: Options = {}): { turn: MotionValue<number>; handlers: Record<'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel', (e: PointerEvent<HTMLElement>) => void> } {
  const turn = useMotionValue(0)
  const grab = useRef<{ angle: number; at: number; speed: number } | null>(null)

  const angleOf = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI
  }

  function onPointerDown(e: PointerEvent<HTMLElement>) {
    if (prefersReducedMotion() || (e.pointerType === 'mouse' && e.button !== 0)) return
    onGrab?.()
    turn.stop()
    e.currentTarget.setPointerCapture(e.pointerId)
    grab.current = { angle: angleOf(e), at: performance.now(), speed: 0 }
  }

  function onPointerMove(e: PointerEvent<HTMLElement>) {
    const g = grab.current
    if (!g) return
    const angle = angleOf(e)
    const delta = ((angle - g.angle + 540) % 360) - 180
    const now = performance.now()
    g.speed = 0.7 * g.speed + 0.3 * ((delta / Math.max(1, now - g.at)) * 1000)
    g.angle = angle
    g.at = now
    turn.set(turn.get() + delta)
  }

  function letGo() {
    const g = grab.current
    grab.current = null
    if (!g) return
    animate(turn, turn.get(), {
      type: 'inertia', velocity: Math.max(-1100, Math.min(1100, g.speed)), timeConstant: 550, power: 0.7,
      modifyTarget: upright ? (v) => Math.round(v / 360) * 360 : undefined,
    })
  }

  return { turn, handlers: { onPointerDown, onPointerMove, onPointerUp: letGo, onPointerCancel: letGo } }
}

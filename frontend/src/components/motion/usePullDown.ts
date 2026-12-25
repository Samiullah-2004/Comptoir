import { useEffect, useRef, type PointerEvent, type RefObject } from 'react'
import type { DragControls } from 'framer-motion'

/** How far a finger moves before it is clear that it is pulling, not tapping. */
const SLOP = 6

/**
 * Lets a sheet be pulled down by its content once that is scrolled to the top. Give the
 * returned handler to the scroller's onPointerDown.
 */
export function usePullDown(scroller: RefObject<HTMLElement | null>, drag: DragControls, enabled: boolean) {
  const start = useRef<PointerEvent | null>(null)

  useEffect(() => {
    const el = scroller.current
    if (!el || !enabled) return
    let pulling = false
    function onMove(e: TouchEvent) {
      const from = start.current
      if (!from || !el || e.touches.length > 1) return
      if (!pulling) {
        const dy = e.touches[0].clientY - from.clientY
        const dx = e.touches[0].clientX - from.clientX
        if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return
        // Sideways, up, or with something above to scroll to: that is the browser's to handle.
        if (dy < 0 || Math.abs(dx) > dy || el.scrollTop > 0) {
          start.current = null
          return
        }
        pulling = true
        drag.start(from)
      }
      // Stops the browser from taking the gesture over as a scroll.
      if (e.cancelable) e.preventDefault()
    }
    function onEnd() {
      pulling = false
      start.current = null
    }
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', onEnd)
    return () => {
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onEnd)
    }
  }, [scroller, drag, enabled])

  return (e: PointerEvent) => {
    const typing = (e.target as Element).closest('input, textarea, select')
    start.current = e.pointerType === 'touch' && e.isPrimary && !typing ? e : null
  }
}

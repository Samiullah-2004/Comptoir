import { useEffect, useState, type RefObject } from 'react'
import { prefersReducedMotion } from '../../lib/motion'

/**
 * Holds something back until it is scrolled to. Nothing starts out hidden: only the
 * observer can say `waiting`, so if it never runs everything is simply there. `size` is
 * set once it has been held back, and stays, for reveals that need to know how far to go.
 */
export function useReveal(ref: RefObject<HTMLElement | null>) {
  const [state, setState] = useState<{ waiting: boolean; size: { width: number; height: number } | null }>({ waiting: false, size: null })
  useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion() || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(([{ isIntersecting, boundingClientRect: { top, width, height } }]) => {
      const waiting = !isIntersecting && top > 0
      setState((s) => (waiting || s.size ? { waiting, size: { width, height } } : s))
      if (!waiting) io.disconnect()
    }, { rootMargin: '0px 0px -15% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  return state
}

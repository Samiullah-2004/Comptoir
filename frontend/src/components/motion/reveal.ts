import { useEffect, type RefObject } from 'react'
import { CSS_EASE, prefersReducedMotion } from '../../lib/motion'

/** What has already made its entrance, so searching or coming back never replays it. */
const seen = new Set<string>()
const targets = new WeakMap<Element, { key: string; reported: boolean }>()
let observer: IntersectionObserver | null = null

function onChange(entries: IntersectionObserverEntry[]) {
  const arriving: Element[] = []
  for (const entry of entries) {
    const target = targets.get(entry.target)
    if (!target) continue
    const first = !target.reported
    target.reported = true
    if (!entry.isIntersecting) continue
    observer?.unobserve(entry.target)
    seen.add(target.key)
    // On screen from the start, flicked past, or on a phone that is already dropping frames: it is simply there.
    const late = performance.now() - entry.time > 34 || entry.boundingClientRect.top < window.innerHeight * 0.6
    if (!first && !late) arriving.push(entry.target)
  }
  arriving.forEach((el, i) => el.animate(
    [{ transform: 'translateY(64px) scale(0.9)' }, { transform: 'none' }],
    { duration: 620, delay: Math.min(i, 3) * 70, easing: CSS_EASE, fill: 'backwards' },
  ))
}

/**
 * Rises into place the first time it scrolls into view. One observer serves the whole
 * menu, and nothing is ever hidden, only moved: a card can be read and tapped all along.
 */
export function useReveal(ref: RefObject<HTMLElement | null>, key: string) {
  useEffect(() => {
    const el = ref.current
    if (!el || seen.has(key) || prefersReducedMotion()) return
    // A little early, so the first frame of the entrance happens below the edge.
    observer ??= new IntersectionObserver(onChange, { rootMargin: '0px 0px 32px 0px' })
    targets.set(el, { key, reported: false })
    observer.observe(el)
    return () => observer?.unobserve(el)
  }, [ref, key])
}

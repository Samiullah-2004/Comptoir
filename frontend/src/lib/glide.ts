import { deviceAsksForLessMotion, prefersReducedMotion } from './motion'

/**
 * Smooth scrolling that follows the site's own motion setting. Chrome ignores
 * `behavior: 'smooth'` and jumps wherever the device has animations off, so there the
 * scrolling is done by hand; everywhere else the browser does it.
 */
const DURATION = 620
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)
const TAKEOVER = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
const running = new WeakMap<Element, () => void>()

const byHand = () => deviceAsksForLessMotion() && !prefersReducedMotion()
const behavior = (): ScrollBehavior => (prefersReducedMotion() ? 'instant' : 'smooth')

/** `goal` is asked again on every frame: sections above can still change height on the way. */
function glide(box: Element, axis: 'scrollTop' | 'scrollLeft', goal: () => number) {
  running.get(box)?.()
  const from = box[axis]
  const start = performance.now()
  let frame = 0
  const stop = () => {
    cancelAnimationFrame(frame)
    running.delete(box)
    TAKEOVER.forEach((type) => window.removeEventListener(type, stop))
  }
  const step = (now: number) => {
    const t = Math.min(1, Math.max(0, now - start) / DURATION)
    box[axis] = from + (goal() - from) * ease(t)
    if (t < 1 && box.isConnected) frame = requestAnimationFrame(step)
    else stop()
  }
  running.set(box, stop)
  // The visitor's own hand always wins.
  TAKEOVER.forEach((type) => window.addEventListener(type, stop, { passive: true }))
  frame = requestAnimationFrame(step)
}

/** Scrolls the page to an element, minding its scroll margin. */
export function glideToElement(el: Element | null, block: 'start' | 'center' = 'start') {
  if (!el) return
  const page = document.scrollingElement
  if (!byHand() || !page) return el.scrollIntoView({ block, behavior: behavior() })
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
  glide(page, 'scrollTop', () => {
    const { top, height } = el.getBoundingClientRect()
    const room = block === 'center' ? (window.innerHeight - height) / 2 : margin
    return Math.max(0, Math.min(page.scrollTop + top - room, page.scrollHeight - page.clientHeight))
  })
}

/** Scrolls inside a box, such as the category strip or the chat. */
export function glideInside(box: Element, to: { left: number } | { top: number }) {
  if (!byHand()) return box.scrollTo({ ...to, behavior: behavior() })
  const [axis, goal, end] = 'left' in to
    ? ['scrollLeft' as const, to.left, box.scrollWidth - box.clientWidth]
    : ['scrollTop' as const, to.top, box.scrollHeight - box.clientHeight]
  glide(box, axis, () => Math.max(0, Math.min(goal, end)))
}

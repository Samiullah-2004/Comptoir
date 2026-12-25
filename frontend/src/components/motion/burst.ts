import { CSS_EASE, prefersReducedMotion } from '../../lib/motion'

const COLOURS = ['var(--color-mustard)', 'var(--color-cream)', '#E2552B', '#8CC79A']

/** A handful of crumbs thrown from the middle of `el`. Decorative, gone in half a second. */
export function burst(el: Element | null, { crumbs = 9, reach = 46 } = {}) {
  if (!el || prefersReducedMotion()) return
  const box = el.getBoundingClientRect()
  const layer = document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  layer.style.cssText = `position:fixed;left:${box.left + box.width / 2}px;top:${box.top + box.height / 2}px;z-index:35;pointer-events:none`
  const turn = Math.random() * Math.PI
  const flights = Array.from({ length: crumbs }, (_, i) => {
    const crumb = document.createElement('span')
    const size = 5 + (i % 3) * 2
    crumb.style.cssText = `position:absolute;width:${size}px;height:${size}px;margin:${-size / 2}px;border-radius:${i % 2 ? '50%' : '2px'};background:${COLOURS[i % COLOURS.length]}`
    layer.append(crumb)
    const angle = turn + (i / crumbs) * 2 * Math.PI
    const far = reach * (0.75 + (i % 3) * 0.2)
    const x = Math.cos(angle) * far
    const y = Math.sin(angle) * far
    return crumb.animate([
      { transform: 'translate(0, 0) scale(0.4)', opacity: 1 },
      { transform: `translate(${x}px, ${y}px) scale(1) rotate(${i * 40}deg)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${x * 1.1}px, ${y * 1.1 + 12}px) scale(0.3) rotate(${i * 60}deg)`, opacity: 0 },
    ], { duration: 520, easing: CSS_EASE, fill: 'both' }).finished
  })
  document.body.append(layer)
  Promise.allSettled(flights).then(() => layer.remove())
}

import { animate, easeInOut } from 'framer-motion'
import { ghostOf } from '../components/motion/photoFlight'
import { prefersReducedMotion, SPRING_POP } from './motion'

function visibleCart() {
  return [...document.querySelectorAll<HTMLElement>('[data-cart-target]')].find((el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight
  })
}

/** The bag dips under the weight, then settles. */
function catchIt(cart: HTMLElement) {
  animate(cart, { y: [0, 5, 0], scale: [1, 0.92, 1] }, { ...SPRING_POP, velocity: 2 })
  const bag = cart.querySelector('svg')
  if (bag) animate(bag, { rotate: [0, -16, 12, -5, 0] }, { duration: 0.45 })
}

const STEPS = 20

/** Up and over, then down into the bag, shrinking and spinning. Drawn as one path so the compositor can fly it. */
function throwPath(dx: number, dy: number, small: number): Keyframe[] {
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS
    const along = easeInOut(t)
    const lift = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 70
    const scale = 1 + (small - 1) * along
    return {
      transform: `translate(${dx * along}px, ${dy * t ** 2.2 + (dy < 0 ? 0 : -lift)}px) scale(${scale}) rotate(${(dx < 0 ? -260 : 260) * t}deg)`,
      opacity: t < 0.85 ? 1 : 1 - (t - 0.85) * 4,
    }
  })
}

/**
 * Sends a copy of the dish photo to the cart. Purely decorative: add the item
 * first, never wait for this. Mark cart buttons with data-cart-target.
 */
export async function flyToCart(source: HTMLElement | null) {
  const cart = visibleCart()
  if (!source || !cart || prefersReducedMotion()) return
  const from = source.getBoundingClientRect()
  const to = cart.getBoundingClientRect()
  const ghost = ghostOf(source, from)
  ghost.style.borderRadius = '50%'
  const dx = to.left + to.width / 2 - (from.left + from.width / 2)
  const dy = to.top + to.height / 2 - (from.top + from.height / 2)
  try {
    await ghost.animate(throwPath(dx, dy, 30 / from.width), { duration: 600, fill: 'both' }).finished
  } finally {
    ghost.remove()
  }
  catchIt(cart)
}

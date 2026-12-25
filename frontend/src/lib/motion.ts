import { useSyncExternalStore } from 'react'

/** Shared timing, so everything on the site moves with the same hand. */
export const EASE = [0.16, 1, 0.3, 1] as const
export const SPRING = { type: 'spring', stiffness: 380, damping: 36 } as const
export const SPRING_SOFT = { type: 'spring', stiffness: 220, damping: 26 } as const
/** A little overshoot, for small things that react: a badge, a check, a bag that catches something. */
export const SPRING_POP = { type: 'spring', stiffness: 520, damping: 20 } as const

/**
 * Whether the site moves is the visitor's choice on this site, not the device's. Windows reports
 * "reduce motion" on every computer where animation effects are off, often only to save power,
 * and those visitors would never see the opening. They are offered the choice instead: a button
 * in the opening, and one in the footer. index.html reads it before the first paint.
 */
const STILL = 'data-still'
const listeners = new Set<() => void>()

export function prefersReducedMotion() {
  return document.documentElement.hasAttribute(STILL)
}

export const deviceAsksForLessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function setReducedMotion(on: boolean) {
  document.documentElement.toggleAttribute(STILL, on)
  try {
    if (on) localStorage.setItem('motion', 'off')
    else localStorage.removeItem('motion')
  } catch { /* storage blocked: it holds until the page is closed */ }
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

export const useReducedMotion = () => useSyncExternalStore(subscribe, prefersReducedMotion)

/** EASE for element.animate(). */
export const CSS_EASE = `cubic-bezier(${EASE.join()})`

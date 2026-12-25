import { useSyncExternalStore } from 'react'

/**
 * Decided by the script at the top of index.html, which paints the first frame
 * of the opening before the app has loaded.
 */
export const PLAY_INTRO = document.documentElement.hasAttribute('data-intro')

let done = !PLAY_INTRO
const listeners = new Set<() => void>()

export function finishIntro() {
  if (done) return
  done = true
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

/** False while the opening card is on screen, so the page can wait for its cue. */
export function useIntroDone() {
  return useSyncExternalStore(subscribe, () => done)
}

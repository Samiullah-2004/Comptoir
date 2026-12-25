import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  const vv = window.visualViewport
  window.addEventListener('resize', onChange)
  vv?.addEventListener('resize', onChange)
  vv?.addEventListener('scroll', onChange)
  return () => {
    window.removeEventListener('resize', onChange)
    vv?.removeEventListener('resize', onChange)
    vv?.removeEventListener('scroll', onChange)
  }
}

function snapshot() {
  const vv = window.visualViewport
  // Zoomed in with two fingers is not the same as a keyboard.
  if (!vv || vv.scale > 1.05) return `${window.innerWidth},${window.innerHeight},0`
  return `${window.innerWidth},${Math.round(vv.height)},${Math.round(Math.max(0, window.innerHeight - vv.height - vv.offsetTop))}`
}

/** The part of the screen you can see: a phone's keyboard covers the rest. */
export function useViewport() {
  const [width, height, covered] = useSyncExternalStore(subscribe, snapshot).split(',').map(Number)
  return { width, height, covered }
}

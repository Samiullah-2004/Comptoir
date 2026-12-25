import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react'

export interface Perch {
  /** How far he has stepped aside, and how far he has sunk below the edge. Below 0 he stands on something. */
  x: number
  y: number
  /** Where a speech bubble fits without covering anything. */
  bubble: { left: number; top: number } | null
}

interface Box { left: number; top: number; right: number; bottom: number }

const HOME: Perch = { x: 0, y: 0, bubble: null }
const AIR = 6
export const BUBBLE = { width: 236, height: 52 }

const overlap = (a: Box, b: Box) => a.left < b.right + AIR && a.right > b.left - AIR && a.top < b.bottom + AIR && a.bottom > b.top - AIR

/** Everything people may want to press in the lower part of the screen, and any toast. */
function controls(top: number, assistant: HTMLElement) {
  const boxes: Box[] = []
  const [width, height] = [window.innerWidth, window.innerHeight]
  for (const el of document.querySelectorAll<HTMLElement>('#root :is(a[href], button, input, select, textarea, summary), body > [popover] :is([role=status], [role=alert])')) {
    const box = el.getBoundingClientRect()
    if (box.width === 0 || box.bottom < top || box.top > height || box.right < 0 || box.left > width) continue
    // The name of a dish opens it, but so does the rest of its card. And he may stand on the cart bar.
    if (el.closest('article :is(h2, h3, h4), [data-cart-target]')) continue
    if (!el.closest('[popover]')) {
      // Buttons that lie under something else, like the hero below the menu, do not count.
      const x = Math.min(width - 1, Math.max(0, box.left + box.width / 2))
      const y = Math.min(height - 1, Math.max(0, box.top + box.height / 2))
      const hit = document.elementsFromPoint(x, y).find((e) => !assistant.contains(e))
      if (hit && !el.contains(hit) && !hit.contains(el) && !hit.closest('[data-cart-target]')) continue
    }
    boxes.push(box)
  }
  return boxes
}

/** Phones, among the dishes: this much of him stays below the edge, so he covers less of the menu. */
const PEEK = 0.42

/** His whole self if there is room, standing on a row of buttons if need be. Else his face over the edge, or a step to the side. */
function findPerch(home: Box, floor: number, obstacles: Box[], headings: Box[], peeking: boolean): Perch {
  const height = home.bottom - home.top
  const least = peeking ? height * PEEK : 0
  const free = (dx: number, sink: number) => {
    const me = { left: home.left + dx, right: home.right + dx, top: home.top + sink, bottom: floor + Math.min(0, sink) }
    return me.left >= 4 && !obstacles.some((o) => overlap(me, o))
  }
  const face = height * Math.min(0.6, 1 - PEEK)
  const hat = height * 0.36
  const steps = Array.from({ length: 24 }, (_, i) => -8 * i)

  let spot: Omit<Perch, 'bubble'> | undefined
  const sinkTo = (dx: number, seen: number) => {
    for (let sink = least; sink <= height - seen; sink += 6) if (free(dx, sink)) return { x: dx, y: sink }
  }
  if (free(0, least)) spot = { x: 0, y: least }
  for (let lift = 4; lift <= height * 0.75; lift += 4) if (!spot && !peeking && free(0, -lift)) spot = { x: 0, y: -lift }
  spot ??= sinkTo(0, face)
  for (const dx of steps) spot ??= sinkTo(dx, face)
  for (const dx of steps) spot ??= sinkTo(dx, hat)
  spot ??= { x: 0, y: height + 40 }

  const me = { left: home.left + spot.x, right: home.right + spot.x, top: home.top + spot.y, bottom: floor + Math.min(0, spot.y) }
  const beside = me.left - BUBBLE.width - 4
  const tries = [0.2, 0.35, 0.5].map((h) => ({ left: beside, top: me.top + height * h }))
  tries.splice(1, 0, { left: me.right - BUBBLE.width - 6, top: me.top - BUBBLE.height - 10 })
  let bubble: Perch['bubble'] = null
  if (spot.y < height) {
    tries.forEach(({ left, top }) => {
      const box = { left, right: left + BUBBLE.width, top: Math.min(top, me.bottom - BUBBLE.height - 8), bottom: 0 }
      box.bottom = box.top + BUBBLE.height
      if (!bubble && box.left >= 8 && ![...obstacles, ...headings].some((o) => overlap(box, o))) bubble = { left: box.left, top: box.top }
    })
  }
  return { ...spot, bubble }
}

interface Options {
  enabled: boolean
  /** Phones: he ducks while the page is scrolling down. */
  shy: boolean
  /** Anything that may have moved the page's buttons or his own place. */
  watch: string
}

/**
 * Finds him a place that covers nothing people want to press. Looked up when the
 * page comes to rest, never while it moves.
 */
export function usePerch(chef: RefObject<HTMLElement | null>, { enabled, shy, watch }: Options): Perch & { moving: boolean } {
  const [perch, setPerch] = useState(HOME)
  const [down, setDown] = useState(false)
  const lastY = useRef(0)

  const settle = useEffectEvent(() => {
    const el = chef.current
    const layer = el?.offsetParent as HTMLElement | null
    if (!el || !layer || !enabled) return
    const top = el.offsetTop
    const home = { left: el.offsetLeft, right: el.offsetLeft + el.offsetWidth, top, bottom: top + el.offsetHeight }
    const headings = [...document.querySelectorAll('#root :is(h1, h2, h3)')].map((h) => h.getBoundingClientRect())
    const next = findPerch(home, home.bottom, controls(top - el.offsetHeight * 0.75 - BUBBLE.height - 20, layer), headings, shy && window.scrollY > window.innerHeight * 0.6)
    setDown(false)
    setPerch((now) => (now.x === next.x && now.y === next.y && now.bubble?.left === next.bubble?.left && now.bubble?.top === next.bubble?.top ? now : next))
  })
  const onMove = useEffectEvent(() => {
    const y = window.scrollY
    if (shy && Math.abs(y - lastY.current) > 4) setDown(y > lastY.current)
    lastY.current = y
  })

  useEffect(() => {
    if (!enabled) return
    let timers: ReturnType<typeof setTimeout>[] = []
    // And once more when cards that slide or fade in have arrived.
    const soon = (ms: number) => {
      timers.forEach(clearTimeout)
      timers = [setTimeout(settle, ms), setTimeout(settle, ms + 650)]
    }
    const onScroll = () => { onMove(); soon(170) }
    // A press can open a stepper, a menu or a longer page.
    const onPress = () => soon(420)
    const onResize = () => soon(120)
    lastY.current = window.scrollY
    soon(60)
    const late = setTimeout(settle, 1400)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    document.addEventListener('click', onPress)
    const toasts = new MutationObserver(() => soon(80))
    document.querySelectorAll('body > [popover]').forEach((el) => toasts.observe(el, { childList: true }))
    // A slow connection: the menu can arrive long after him.
    const root = document.getElementById('root')
    const page = new ResizeObserver(() => soon(120))
    if (root) page.observe(root)
    return () => {
      timers.forEach(clearTimeout)
      clearTimeout(late)
      toasts.disconnect()
      page.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('click', onPress)
    }
  }, [enabled, watch])

  return { ...perch, moving: down }
}

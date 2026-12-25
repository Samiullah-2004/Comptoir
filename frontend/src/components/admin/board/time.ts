import { useSyncExternalStore } from 'react'
import type { Order } from '../../../types'

const TICK_MS = 15_000
const listeners = new Set<() => void>()
let now = Date.now()
let timer: ReturnType<typeof setInterval> | undefined

function tick() {
  now = Date.now()
  listeners.forEach((l) => l())
}

/** One timer for every ticket. It also catches up when a sleeping tablet wakes. */
function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) {
    now = Date.now()
    timer = setInterval(tick, TICK_MS)
    document.addEventListener('visibilitychange', tick)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    clearInterval(timer)
    document.removeEventListener('visibilitychange', tick)
  }
}

const minutesSince = (iso: string) => Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000))
const placed = (order: Order) => order.placedAt ?? order.createdAt

/** Re-renders only when the minute changes. */
export function useAge(order: Order) {
  return useSyncExternalStore(subscribe, () => minutesSince(placed(order)))
}

export function useAnyOlderThan(orders: Order[], minutes: number) {
  return useSyncExternalStore(subscribe, () => orders.some((o) => minutesSince(placed(o)) >= minutes))
}

export function formatAge(minutes: number) {
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ${minutes % 60} min`
  const days = Math.floor(hours / 24)
  return days === 1 ? '1 day' : `${days} days`
}

export function formatTime(iso: string) {
  const date = new Date(iso)
  // The no-break space keeps am and pm on the same line as the time.
  const time = date.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s(?=[ap]m$)/i, '\u00a0')
  if (date.toDateString() === new Date().toDateString()) return time
  return `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${time}`
}

import { useSyncExternalStore } from 'react'

/**
 * Sheets can sit on top of each other and close in any order, so what they
 * share lives here: the page's scroll lock, and which one is on top.
 */
let locks = 0
let before = { overflow: '', paddingRight: '' }

/** Holds the page still until every sheet has let go. */
export function lockScroll() {
  const { style } = document.body
  if (locks++ === 0) {
    before = { overflow: style.overflow, paddingRight: style.paddingRight }
    // Measured first: no sideways jump when the scrollbar goes.
    const gap = window.innerWidth - document.documentElement.clientWidth
    style.overflow = 'hidden'
    style.paddingRight = `${gap}px`
  }
  return () => { if (--locks === 0) Object.assign(style, before) }
}

let stack: HTMLDialogElement[] = []
const listeners = new Set<() => void>()

function setStack(next: HTMLDialogElement[]) {
  stack = next
  listeners.forEach((l) => l())
}

/** Call when a sheet opens; call the result as soon as it starts to close. */
export function pushSheet(el: HTMLDialogElement) {
  setStack([...stack, el])
  return () => setStack(stack.filter((s) => s !== el))
}

/** Puts back a sheet the browser closed, under the ones that were on top of it. */
export function reopenSheet(el: HTMLDialogElement) {
  el.showModal()
  for (const above of stack.slice(stack.indexOf(el) + 1)) {
    above.close()
    above.showModal()
  }
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

/** Everything outside an open dialog is dead to clicks, so toasts have to live inside this one. */
export function useTopSheet() {
  return useSyncExternalStore(subscribe, () => stack.at(-1) ?? null)
}

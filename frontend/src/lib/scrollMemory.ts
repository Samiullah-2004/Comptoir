/** Where each visited page was scrolled to, so Back returns to the same dish. */
const positions = new Map<string, number>()

if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual'
  // A reload starts with an empty map, but the browser remembers.
  window.addEventListener('pagehide', () => { history.scrollRestoration = 'auto' })
  window.addEventListener('pageshow', () => { history.scrollRestoration = 'manual' })
}

export const rememberScroll = (key: string) => { positions.set(key, window.scrollY) }
export const scrollFor = (key: string) => positions.get(key) ?? 0

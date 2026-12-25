import { flushSync } from 'react-dom'
import { useTheme } from '../../context/ThemeContext'
import { CSS_EASE, prefersReducedMotion } from '../../lib/motion'

/**
 * The browser would cross-fade the two pictures. Here one is simply uncovered on top of the
 * other, so the new colours have to be there at once, without their usual fades.
 */
const PLAIN = '*,*::before,*::after{transition:none!important}::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}'

/** Switches the theme in a circle that opens from the button. Plain switch where that is not supported. */
export function useThemeReveal() {
  const { theme, toggleTheme } = useTheme()

  function toggle(from?: Element | null) {
    if (!from || !document.startViewTransition || prefersReducedMotion()) return toggleTheme()
    const box = from.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const style = document.createElement('style')
    style.textContent = PLAIN
    document.head.append(style)
    const change = document.startViewTransition(() => flushSync(toggleTheme))
    change.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
        { duration: 480, easing: CSS_EASE, pseudoElement: '::view-transition-new(root)' },
      )
    }, () => { /* skipped: the theme has changed all the same */ })
    change.finished.finally(() => style.remove())
  }

  return { theme, toggle }
}

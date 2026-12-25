import { useDeferredValue, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { useNavigationType } from 'react-router-dom'
import { CSS_EASE, SPRING, prefersReducedMotion } from '../lib/motion'

interface Props {
  page: string
  /** Where this page should start: the top, or where Back left off. */
  scrollTo: number
  children: ReactNode
}

let shownPage: string | null = null

/**
 * The wrapper only fades (and clips, or a phone would zoom out to fit the drift): a transform on it would trap every fixed child. The page's own
 * <main> drifts in from the side we are heading to, and is let go as soon as it arrives.
 */
export default function PageTransition({ page, scrollTo, children }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const back = useNavigationType() === 'POP'
  // Rendered in the background first. A page whose code is already here then simply appears,
  // where Suspense would hold its loading screen up for a third of a second.
  const [firstLoad] = useState(() => shownPage === null)
  const ready = useDeferredValue(true, firstLoad)

  // Both wait until the old page is gone and this one is on screen.
  useLayoutEffect(() => {
    if (!ready || shownPage === null || shownPage === page) return
    window.scrollTo({ top: scrollTo, behavior: 'instant' })
    // Back in the middle of a long page, the place itself is what you want to recognise.
    if (scrollTo > 200 || prefersReducedMotion()) return
    const main = el.current?.querySelector('main')
    main?.animate({ transform: [`translateX(${back ? -36 : 36}px)`, 'none'] }, { duration: 380, easing: CSS_EASE })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on arrival
  }, [ready])

  // The link that was pressed is gone. Start keyboards and screen readers at the new page.
  useEffect(() => {
    if (!ready) return
    if (shownPage !== null && shownPage !== page && !el.current?.contains(document.activeElement)) el.current?.focus({ preventScroll: true })
    shownPage = page
  }, [page, ready])

  return (
    <motion.div ref={el} tabIndex={-1} className="overflow-x-clip outline-none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.22 }}>
      {ready ? children : (
        <div role="status" aria-label="Loading" className="flex min-h-svh items-center justify-center">
          <motion.img src="/logo-mark.webp" alt="" className="w-16" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ ...SPRING, delay: 0.35 }} />
        </div>
      )}
    </motion.div>
  )
}

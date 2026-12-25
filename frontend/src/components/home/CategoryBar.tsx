import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion'
import { glideInside, glideToElement } from '../../lib/glide'
import { CSS_EASE, prefersReducedMotion, SPRING } from '../../lib/motion'
import type { Category } from '../../types'
import DishPhoto from '../DishPhoto'
import { SearchIcon, XIcon } from '../icons'

interface Props {
  categories: Category[]
  query: string
  onQuery: (q: string) => void
  resultCount: number
}

/** How far through the menu we are, 0 to 1. Measured when the page changes size, not while scrolling. */
function useMenuProgress(ids: string) {
  const { scrollY } = useScroll()
  const from = useMotionValue(0)
  const length = useMotionValue(1)
  useEffect(() => {
    const menu = document.getElementById('menu')
    const all = ids.split(',')
    if (!menu) return
    const measure = () => {
      const first = document.getElementById(`section-${all[0]}`)
      const last = document.getElementById(`section-${all.at(-1)}`)
      if (!first || !last) return
      const top = first.getBoundingClientRect().top + window.scrollY - 140
      from.set(top)
      length.set(Math.max(1, last.getBoundingClientRect().bottom + window.scrollY - window.innerHeight - top))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(menu)
    return () => observer.disconnect()
  }, [ids, from, length])
  return useTransform(() => Math.min(1, Math.max(0, (scrollY.get() - from.get()) / length.get())))
}

/** Sticky. Owns its own scroll-spy state so scrolling never re-renders the menu. */
export default function CategoryBar({ categories, query, onQuery, resultCount }: Props) {
  const [active, setActive] = useState<string | null>(null)
  const [searching, setSearching] = useState(false)
  const strip = useRef<HTMLDivElement>(null)
  const chips = useRef(new Map<string, HTMLAnchorElement>())
  const field = useRef<HTMLInputElement>(null)
  const fieldBox = useRef<HTMLDivElement>(null)
  // Set while a tapped category scrolls into view, so the ones it passes do not light up.
  const jumping = useRef<ReturnType<typeof setTimeout>>(undefined)
  const showField = searching || query !== ''
  const ids = categories.map((c) => c.id).join()
  const progress = useMenuProgress(ids)

  // The pill is a window onto a second, lit row, so each name changes colour exactly where its edge is.
  const left = useSpring(0, SPRING)
  const right = useSpring(0, SPRING)
  const pill = useTransform(() => `inset(0px calc(100% - ${right.get()}px) 0px ${left.get()}px round 22px)`)

  useEffect(() => {
    const sections = ids.split(',').map((id) => document.getElementById(`section-${id}`)).filter((el) => el !== null)
    const observer = new IntersectionObserver((entries) => {
      if (jumping.current) return
      const hit = entries.find((e) => e.isIntersecting)
      if (hit) setActive(hit.target.id.replace('section-', ''))
    }, { rootMargin: '-170px 0px -65% 0px' })
    sections.forEach((s) => observer.observe(s))
    return () => observer.disconnect()
  }, [ids])

  useLayoutEffect(() => {
    const el = strip.current
    if (!el) return
    const place = () => {
      const chip = active && chips.current.get(active)
      if (!chip) {
        right.jump(left.get())
        return false
      }
      const end = chip.offsetLeft + chip.offsetWidth
      if (right.get() - left.get() < 1 || prefersReducedMotion()) {
        left.jump(chip.offsetLeft)
        right.jump(end)
      } else {
        left.set(chip.offsetLeft)
        right.set(end)
      }
      return chip
    }
    const chip = place()
    if (chip) glideInside(el, { left: chip.offsetLeft - el.clientWidth / 2 + chip.clientWidth / 2 })
    // Chips change width when the font arrives, and have none while the search field covers them.
    const observer = new ResizeObserver(place)
    chips.current.forEach((c) => observer.observe(c))
    return () => observer.disconnect()
  }, [active, ids, left, right])

  function jump(id: string) {
    setActive(id)
    clearTimeout(jumping.current)
    jumping.current = setTimeout(() => { jumping.current = undefined }, 900)
    glideToElement(document.getElementById(`section-${id}`))
  }

  function openSearch() {
    setSearching(true)
    requestAnimationFrame(() => {
      field.current?.focus()
      // The round button grows into the field.
      if (!prefersReducedMotion()) fieldBox.current?.animate({ clipPath: ['inset(0 86% 0 0 round 22px)', 'inset(0 0 0 0 round 22px)'] }, { duration: 320, easing: CSS_EASE })
    })
  }

  function closeSearch() {
    onQuery('')
    setSearching(false)
  }

  const face = (cat: Category) => {
    const cover = cat.menuItems.find((m) => m.featured) ?? cat.menuItems[0]
    return (
      <>
        <span className="w-8"><DishPhoto url={cover?.imageUrl} alt="" size={32} shape="disc" className="rounded-full" /></span>
        <span className="whitespace-nowrap">{cat.name}</span>
      </>
    )
  }
  const chip = 'flex h-11 shrink-0 items-center gap-2 rounded-full pl-1.5 pr-4 text-[15px] font-semibold'

  return (
    <div id="menu-bar" className="sticky z-30 -mx-4 bg-bg px-4 py-2 sm:-mx-8 sm:px-8 [@media(max-height:480px)]:py-1" style={{ top: 'var(--header-h, 64px)' }}>
      <div className="flex items-center gap-2">
        <div className={`relative shrink-0 ${showField ? 'w-full md:w-72' : 'w-11 md:w-72'}`}>
          <div ref={fieldBox}>
            <SearchIcon className={`pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-text-secondary ${showField ? '' : 'max-md:hidden'}`} />
            <input
              ref={field} type="search" value={query} maxLength={60} onChange={(e) => onQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') closeSearch() }}
              aria-label="Search the menu" placeholder="Search dishes"
              className={`input-field min-h-11! rounded-full! py-2! pl-11! pr-11! [&::-webkit-search-cancel-button]:hidden ${showField ? '' : 'max-md:hidden'}`}
            />
          </div>
          {!showField && (
            <button type="button" aria-label="Search the menu" onClick={openSearch} className="icon-btn bg-raised transition-transform active:scale-90 md:hidden"><SearchIcon /></button>
          )}
          {showField && (
            <button type="button" onClick={closeSearch} aria-label="Close search" className={`icon-btn absolute right-0 top-0 ${query ? '' : 'md:hidden'}`}><XIcon className="h-4 w-4" /></button>
          )}
        </div>

        <nav aria-label="Menu categories" className={`relative min-w-0 flex-1 ${showField ? 'max-md:hidden' : ''}`}>
          <div ref={strip} className="no-scrollbar relative overflow-x-auto pr-8">
            <div className="relative flex w-max gap-1">
              {categories.map((cat) => (
                <a
                  key={cat.id} href={`#section-${cat.id}`} aria-current={active === cat.id || undefined}
                  ref={(el) => { if (el) chips.current.set(cat.id, el); else chips.current.delete(cat.id) }}
                  onClick={(e) => { e.preventDefault(); jump(cat.id) }}
                  className={`${chip} text-text transition-colors hover:bg-raised`}
                >
                  {face(cat)}
                </a>
              ))}
              <motion.div aria-hidden style={{ clipPath: pill }} className="pointer-events-none absolute inset-0 flex gap-1 bg-accent text-on-accent">
                {categories.map((cat) => <span key={cat.id} className={chip}>{face(cat)}</span>)}
              </motion.div>
            </div>
          </div>
          <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-bg to-transparent" />
        </nav>
      </div>
      {!query && <motion.span aria-hidden style={{ scaleX: progress }} className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-mustard" />}
      <p className="sr-only" aria-live="polite">{query ? `${resultCount} dishes found` : ''}</p>
    </div>
  )
}

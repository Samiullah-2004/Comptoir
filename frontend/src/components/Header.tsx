import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll, type Variants } from 'framer-motion'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { brand } from '../config/brand'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { EASE } from '../lib/motion'
import { formatPKR } from '../lib/pricing'
import MenuToggleIcon from './motion/MenuToggleIcon'
import NumberTicker from './motion/NumberTicker'
import { useThemeReveal } from './motion/useThemeReveal'
import { BagIcon, MoonIcon, SunIcon } from './icons'

const panel: Variants = {
  shut: { opacity: 0, y: -14, transition: { duration: 0.14 } },
  open: { opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE, delayChildren: 0.03, staggerChildren: 0.04 } },
}
const row: Variants = { shut: { opacity: 0, x: -20 }, open: { opacity: 1, x: 0, transition: { duration: 0.35, ease: EASE } } }

/** `overlay` sits on the dark hero until the page scrolls. */
export default function Header({ overlay = false }: { overlay?: boolean }) {
  const { user, logout } = useAuth()
  const { count, total, setDrawerOpen } = useCart()
  const { theme, toggle } = useThemeReveal()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(() => window.scrollY > 24)
  const bar = useRef<HTMLElement>(null)

  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 24))

  // Sticky elements further down the page sit flush under this bar.
  useEffect(() => {
    const el = bar.current
    if (!el) return
    const update = () => document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    function onPointer(e: PointerEvent) {
      if (!bar.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const clear = overlay && !scrolled && !menuOpen
  const links = [
    { to: '/', label: 'Menu' },
    { to: '/orders', label: user ? 'My orders' : 'Track order' },
    ...(user?.role === 'ADMIN' ? [{ to: '/admin', label: 'Kitchen' }] : []),
  ]

  return (
    <header
      ref={bar}
      className={`top-0 z-40 transition-colors duration-300 ${overlay ? 'fixed inset-x-0' : 'sticky'} ${clear ? 'bg-transparent text-cream' : 'bg-bg text-text'}`}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-1 px-4 sm:px-8 md:h-[72px] [@media(max-height:480px)]:h-14">
        <Link to="/" className="group flex min-h-11 min-w-11 items-center gap-2 rounded-full sm:mr-3 sm:gap-2.5" aria-label={`${brand.name} home`}>
          <img src={brand.logo} alt="" width={40} height={40} className="h-10 w-10 object-contain transition-transform duration-500 ease-out-expo group-hover:-rotate-12 group-hover:scale-110 group-active:scale-95" />
          {/* The opening flies its big name to this one. */}
          <span data-brand-name className="font-display text-2xl max-[379px]:text-xl max-[349px]:hidden">{brand.name}</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center md:flex">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === '/'} className="group relative flex h-11 items-center px-4 text-[15px] font-semibold">
              {({ isActive }) => (
                <span className="relative">
                  {l.label}
                  <span className={`absolute -bottom-1 left-0 h-[3px] w-full origin-left rounded-full bg-mustard transition-transform duration-300 ease-out ${isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'}`} />
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex-1" />

        <button type="button" onClick={(e) => toggle(e.currentTarget)} aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} className={`icon-btn overflow-hidden ${clear ? 'hover:bg-white/10!' : ''}`}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={theme} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.18 }}>
              {theme === 'light' ? <MoonIcon /> : <SunIcon />}
            </motion.span>
          </AnimatePresence>
        </button>

        {user ? (
          <button type="button" onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} aria-label="Your account" className="icon-btn hidden md:inline-flex">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-mustard font-bold text-[#2A0812]">
              {(user.name || user.email).charAt(0).toUpperCase()}
            </span>
          </button>
        ) : (
          <Link to="/login" className="hidden h-11 items-center px-4 text-[15px] font-semibold md:flex">Log in</Link>
        )}

        <button
          type="button" data-cart-target onClick={() => setDrawerOpen(true)}
          aria-label={count ? `Your order, ${count} ${count === 1 ? 'item' : 'items'}` : 'Your order, empty'}
          className={`relative ml-1 flex h-11 items-center gap-2 rounded-full px-3 font-bold transition-[background-color,color] duration-200 md:px-4 ${count ? 'bg-mustard text-[#2A0812]' : clear ? 'bg-white/10 hover:bg-white/20' : 'bg-raised hover:bg-border'}`}
        >
          <BagIcon />
          {count > 0 && <NumberTicker value={count} />}
          {count > 0 && <span className="hidden border-l border-[#2A0812]/25 pl-2 lg:inline"><NumberTicker value={total} format={formatPKR} /></span>}
        </button>

        <button type="button" onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} className="icon-btn md:hidden">
          <MenuToggleIcon open={menuOpen} />
        </button>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div key="shade" aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={() => setMenuOpen(false)} className="absolute inset-x-0 top-full h-dvh bg-black/60 md:hidden" />
        )}
        {menuOpen && (
          <motion.div
            key="menu" variants={panel} initial="shut" animate="open" exit="shut"
            className="absolute inset-x-0 top-full max-h-[calc(100dvh-var(--header-h,64px))] overflow-y-auto rounded-b-[24px] border-t border-border bg-bg p-3 text-text shadow-2xl md:inset-x-auto md:right-8 md:w-72 md:rounded-[20px] md:border md:bg-surface"
          >
            {user && (
              <motion.div variants={row} className="px-4 py-2">
                <p className="truncate font-bold">{user.name}</p>
                <p className="truncate text-sm text-text-secondary">{user.email}</p>
              </motion.div>
            )}
            {links.map((l) => (
              <motion.div key={l.to} variants={row} className="md:hidden">
                <NavLink to={l.to} end={l.to === '/'} onClick={() => setMenuOpen(false)} className={({ isActive }) => `flex h-13 items-center gap-3 rounded-[14px] px-4 text-xl font-bold hover:bg-raised active:bg-raised ${isActive ? 'text-accent-fg' : ''}`}>{l.label}</NavLink>
              </motion.div>
            ))}
            {user ? (
              <motion.div variants={row}>
                <Link to="/orders" onClick={() => setMenuOpen(false)} className="hidden h-12 items-center rounded-[14px] px-4 font-semibold hover:bg-raised md:flex">My orders</Link>
                <button type="button" onClick={() => { logout(); setMenuOpen(false); navigate('/') }} className="flex h-12 w-full items-center rounded-[14px] px-4 text-left font-semibold text-accent-fg hover:bg-raised">Log out</button>
              </motion.div>
            ) : (
              <motion.div variants={row} className="mt-2 grid grid-cols-2 gap-2">
                <Link to="/login" onClick={() => setMenuOpen(false)} className="btn btn-secondary">Log in</Link>
                <Link to="/register" onClick={() => setMenuOpen(false)} className="btn btn-primary">Sign up</Link>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

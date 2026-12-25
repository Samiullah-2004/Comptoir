import { useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Link, Navigate, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { brand } from '../../config/brand'
import { useAuth } from '../../context/AuthContext'
import { useSocketConnected } from '../../hooks/useSocket'
import { SPRING } from '../../lib/motion'
import { useThemeReveal } from '../motion/useThemeReveal'
import { MoonIcon, SunIcon } from '../icons'
import { EmptyState } from '../StatusViews'
import StaffOrdersProvider from './board/StaffOrdersProvider'
import WaitingBadge from './board/WaitingBadge'
import StaffMenu from './StaffMenu'

const TABS = [
  { to: '/admin', label: 'Orders' },
  { to: '/admin/menu', label: 'Menu' },
  { to: '/admin/insights', label: 'Insights' },
]

interface Props {
  title: string
  /** Page-level controls, shown beside the title. */
  actions?: ReactNode
  children: ReactNode
}

/** The frame around every staff page: who you are, where you are, and whether you are live. */
export default function AdminLayout({ title, actions, children }: Props) {
  const { user, logout } = useAuth()
  const { theme, toggle } = useThemeReveal()
  const connected = useSocketConnected()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const [leaving, setLeaving] = useState(false)

  // Still on screen while it fades out after logging out, and must not send anyone to the login page.
  if (!user && leaving) return null
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />
  if (user.role !== 'ADMIN') {
    return (
      <div className="flex min-h-svh items-center justify-center bg-bg">
        <EmptyState page title="This page is for staff" description="You are logged in with a customer account." action={<Link to="/" className="btn btn-primary">Go to the menu</Link>} />
      </div>
    )
  }

  function leave() {
    setLeaving(true)
    logout()
    navigate('/')
  }

  return (
    <StaffOrdersProvider>
      <div className="min-h-svh bg-bg">
        <header className="sticky top-0 z-40 border-b border-border bg-bg">
          <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-2 px-4 max-[349px]:gap-1 max-[349px]:px-2 sm:px-6">
            <Link to="/" aria-label={`Open the ${brand.name} menu`} className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full sm:mr-2">
              <img src={brand.logo} alt="" width={36} height={36} className="h-9 w-9 object-contain" />
              <span className="hidden font-display text-xl lg:inline">{brand.name}</span>
            </Link>
            <nav aria-label="Staff" className="flex gap-0.5">
              {TABS.map((tab) => (
                <NavLink key={tab.to} to={tab.to} end className={({ isActive }) => `relative flex h-11 items-center rounded-full px-3.5 font-semibold max-[379px]:px-2.5 max-[349px]:px-2 sm:px-5 ${isActive ? 'text-on-accent' : 'hover:bg-raised'}`}>
                  {({ isActive }) => (
                    <>
                      {isActive && <motion.span layoutId="admin-tab" layoutDependency={pathname} className="absolute inset-0 rounded-full bg-accent" transition={SPRING} />}
                      <span className="relative">{tab.label}</span>
                      {tab.to === '/admin' && <WaitingBadge />}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
            <div className="flex-1" />
            <p role="status" className="hidden items-center gap-2 px-2 text-sm font-semibold sm:flex">
              <span className={`h-2.5 w-2.5 rounded-full ${connected ? 'bg-success' : 'bg-tomato'}`} />
              {connected ? 'Live' : 'Reconnecting'}
            </p>
            <button type="button" onClick={(e) => toggle(e.currentTarget)} aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} className="icon-btn hidden md:inline-flex">
              {theme === 'light' ? <MoonIcon /> : <SunIcon />}
            </button>
            <button type="button" onClick={leave} className="hidden h-11 rounded-full px-3 text-[15px] font-semibold hover:bg-raised md:block">Log out</button>
            <StaffMenu onLogout={leave} />
          </div>
        </header>
        {!connected && (
          <p role="alert" className="bg-mustard px-4 py-2 text-center text-sm font-bold text-[#2A0812] sm:hidden">Reconnecting. New orders may be late.</p>
        )}
        <main className="mx-auto max-w-[1600px] px-4 pb-16 pt-6 sm:px-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
            {actions}
          </div>
          {children}
        </main>
      </div>
    </StaffOrdersProvider>
  )
}

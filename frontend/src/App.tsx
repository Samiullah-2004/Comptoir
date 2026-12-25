import { lazy, Suspense, useEffect, useLayoutEffect } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import AssistantMount from './components/assistant/AssistantMount'
import CartBar from './components/CartBar'
import CartDrawer from './components/CartDrawer'
import PageBoundary from './components/PageBoundary'
import PageTransition from './components/PageTransition'
import { useCart } from './context/CartContext'
import { rememberScroll, scrollFor } from './lib/scrollMemory'
import Menu from './pages/Menu'

// The menu is the landing page, so it ships in the main bundle. Everything
// else (including the admin charts) loads on demand.
const loadCheckout = () => import('./pages/Checkout')
const loadTrack = () => import('./pages/Track')
const Checkout = lazy(loadCheckout)
const Track = lazy(loadTrack)
const Orders = lazy(() => import('./pages/Orders'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const AdminBoard = lazy(() => import('./pages/admin/Board'))
const AdminMenu = lazy(() => import('./pages/admin/Menu'))
const AdminInsights = lazy(() => import('./pages/admin/Insights'))
const NotFound = lazy(() => import('./pages/NotFound'))

function RouteFallback() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-bg" role="status" aria-label="Loading">
      <img src="/logo-mark.webp" alt="" className="w-16 animate-pulse" />
    </div>
  )
}

/** Old links, and Stripe sessions opened before the update, still point at /cart. */
function CartRedirect() {
  const { search } = useLocation()
  return <Navigate to={`/checkout${search}`} replace />
}

export default function App() {
  const location = useLocation()
  const { count, setDrawerOpen } = useCart()
  const goingBack = useNavigationType() === 'POP'
  const path = location.pathname
  const inAdmin = path.startsWith('/admin')
  const ordering = !inAdmin && path !== '/checkout'
  const showBar = ordering && path !== '/login' && path !== '/register' && !path.startsWith('/track/')

  // The cleanup runs as we leave, while the old page is still on screen.
  useLayoutEffect(() => () => rememberScroll(location.key), [location.key])

  useEffect(() => {
    setDrawerOpen(false)
    // The admin swaps its sections in place, without a page transition.
    if (inAdmin) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [path, inAdmin, setDrawerOpen])

  const cartBar = showBar && count > 0
  // The hero and others make room for the bar.
  useEffect(() => { document.documentElement.toggleAttribute('data-cart-bar', cartBar) }, [cartBar])

  // Once the landing page has settled, warm the next steps of an order.
  useEffect(() => {
    const prefetch = () => { for (const load of [loadCheckout, loadTrack]) load().catch(() => { /* asked for again when it is opened */ }) }
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(prefetch, { timeout: 5000 })
      return () => window.cancelIdleCallback(id)
    }
    const t = setTimeout(prefetch, 3000)
    return () => clearTimeout(t)
  }, [])

  // The admin keeps its own frame while its sections change.
  const pageKey = inAdmin ? '/admin' : path

  return (
    <>
      <PageBoundary page={pageKey}>
        <Suspense fallback={<RouteFallback />}>
          <AnimatePresence mode="wait" initial={false}>
            <PageTransition key={pageKey} page={pageKey} scrollTo={goingBack ? scrollFor(location.key) : 0}>
              <Routes location={location}>
                <Route path="/" element={<Menu />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/cart" element={<CartRedirect />} />
                <Route path="/track/:token" element={<Track />} />
                <Route path="/orders" element={<Orders />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/admin" element={<AdminBoard />} />
                <Route path="/admin/menu" element={<AdminMenu />} />
                <Route path="/admin/insights" element={<AdminInsights />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </PageTransition>
          </AnimatePresence>
        </Suspense>
      </PageBoundary>
      {!inAdmin && <CartDrawer />}
      {showBar && <CartBar />}
      {!inAdmin && <AssistantMount hidden={!showBar} raised={cartBar} />}
    </>
  )
}

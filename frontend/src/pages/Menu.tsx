import { Fragment, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useQuery } from '@apollo/client/react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import CategoryBanner from '../components/home/CategoryBanner'
import CategoryBar from '../components/home/CategoryBar'
import DishCard from '../components/home/DishCard'
import DishSheet from '../components/home/DishSheet'
import Hero from '../components/home/Hero'
import OrderAgain from '../components/home/OrderAgain'
import SpinTable from '../components/home/SpinTable'
import Footer from '../components/Footer'
import Header from '../components/Header'
import { ErrorState, MenuSkeleton, SlowLoadingHint } from '../components/StatusViews'
import { ClockIcon } from '../components/icons'
import { categoryBanners } from '../config/brand'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import { GET_CATEGORIES } from '../graphql/queries'
import { usePageTitle } from '../hooks/usePageTitle'
import { useReconnect, useSocketEvent } from '../hooks/useSocket'
import { useStoreSettings } from '../hooks/useStoreSettings'
import { flyToCart } from '../lib/flyToCart'
import { glideToElement } from '../lib/glide'
import { discFor } from '../lib/image'
import { formatPKR, MAX_QUANTITY_PER_ITEM } from '../lib/pricing'
import { searchMenu } from '../lib/search'
import type { Category, MenuItem } from '../types'

const NO_CATEGORIES: Category[] = []

export default function Menu() {
  const { data: current, previousData, loading, error, refetch } = useQuery<{ categories: Category[] }>(GET_CATEGORIES)
  // Logging out clears the cache. The menu is the same for everyone, so keep showing it.
  const data = current ?? previousData
  const { items, quantityByDish, addItem, updateQuantity } = useCart()
  const { toast } = useToast()
  const settings = useStoreSettings()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const openedHere = useRef(false)
  usePageTitle('Menu')
  const refresh = () => { refetch().catch(() => {}) }
  useSocketEvent('menuUpdated', refresh)
  useReconnect(refresh)

  // Sold-out dishes drop to the end of their category.
  const all = useMemo(() => (data?.categories ?? NO_CATEGORIES)
    .filter((c) => c.menuItems.length > 0)
    .map((c) => ({ ...c, menuItems: [...c.menuItems].sort((a, b) => Number(b.available) - Number(a.available)) })), [data])
  const dishes = useMemo(() => all.flatMap((c) => c.menuItems), [all])
  const shown = useMemo(() => searchMenu(all, deferredQuery), [all, deferredQuery])
  // The round ones can go on the spinning table, which stands after the last pizza category.
  const pizzas = useMemo(() => dishes.filter((d) => discFor(d.imageUrl)), [dishes])
  const lastPizzas = all.findLast((c) => c.menuItems.some((d) => discFor(d.imageUrl)))?.id
  const resultCount = shown.reduce((n, c) => n + c.menuItems.length, 0)

  // Fewer results make the page shorter, which can leave you staring at the footer.
  const searched = useRef(deferredQuery)
  useLayoutEffect(() => {
    if (searched.current === deferredQuery) return
    searched.current = deferredQuery
    const menu = document.getElementById('menu')
    if (menu && menu.getBoundingClientRect().top < 0) menu.scrollIntoView({ behavior: 'instant' })
  }, [deferredQuery])

  // The open dish lives in the URL, so Back closes it and the link can be shared. The router
  // updates at low priority, which a busy phone can put off for seconds, so a tap does not wait for it.
  const inUrl = params.get('dish')
  const [seenInUrl, setSeenInUrl] = useState(inUrl)
  const [dishId, setDishId] = useState(inUrl)
  if (inUrl !== seenInUrl) {
    setSeenInUrl(inUrl)
    setDishId(inUrl)
  }
  // Pressing Back before the router has caught up would otherwise leave the sheet open.
  useLayoutEffect(() => {
    const onBack = () => setDishId(new URLSearchParams(window.location.search).get('dish'))
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [])
  const openDish = dishes.find((d) => d.id === dishId) ?? null

  // The router makes these anew for every address. Through a ref, opening a dish does not redraw every card.
  const router = useRef({ navigate, setParams })
  useLayoutEffect(() => { router.current = { navigate, setParams } }, [navigate, setParams])

  const open = useCallback((dish: MenuItem) => {
    openedHere.current = true
    setDishId(dish.id)
    router.current.setParams((p) => { p.set('dish', dish.id); return p }, { preventScrollReset: true })
  }, [])

  const close = useCallback(() => {
    setDishId(null)
    if (openedHere.current) {
      openedHere.current = false
      router.current.navigate(-1)
    } else {
      router.current.setParams((p) => { p.delete('dish'); return p }, { replace: true })
    }
  }, [])

  const add = useCallback((dish: MenuItem, photo: HTMLElement | null) => {
    addItem({ menuItemId: dish.id, name: dish.name, price: dish.price, imageUrl: dish.imageUrl })
    flyToCart(photo)
  }, [addItem])

  // The card's stepper edits the plain line first, then any line with a note.
  const lines = useRef(items)
  useEffect(() => { lines.current = items }, [items])
  const setQuantity = useCallback((dish: MenuItem, next: number) => {
    const mine = lines.current.filter((l) => l.menuItemId === dish.id)
    const now = mine.reduce((n, l) => n + l.quantity, 0)
    const line = mine.find((l) => !l.note) ?? mine.at(-1)
    if (next > now || !line) addItem({ menuItemId: dish.id, name: dish.name, price: dish.price, imageUrl: dish.imageUrl })
    else updateQuantity(line.lineId, line.quantity - 1)
  }, [addItem, updateQuantity])

  function addFromSheet(dish: MenuItem, quantity: number, note: string) {
    addItem({ menuItemId: dish.id, name: dish.name, price: dish.price, imageUrl: dish.imageUrl, note }, quantity)
    close()
    const room = MAX_QUANTITY_PER_ITEM - (quantityByDish[dish.id] ?? 0)
    if (quantity > room) toast(`We take up to ${MAX_QUANTITY_PER_ITEM} of one dish per order${room > 0 ? `, so we added ${room}` : ''}`, { tone: 'info', duration: 6000 })
    else toast(quantity > 1 ? `${quantity} ${dish.name} added` : `${dish.name} added`)
  }

  const goToMenu = () => glideToElement(document.getElementById('menu'))
  function skipToMenu(e: MouseEvent) {
    e.preventDefault()
    const menu = document.getElementById('menu')
    menu?.focus({ preventScroll: true })
    menu?.scrollIntoView({ behavior: 'instant' })
  }

  return (
    <div className="bg-bg">
      <a href="#menu" onClick={skipToMenu} className="btn btn-primary fixed! left-4 top-3 z-50 not-focus:sr-only">Skip to the menu</a>
      <Header overlay />
      <Hero dishes={dishes} onAdd={add} onOrder={goToMenu} />

      {/* Slides up over the hero like a counter top. */}
      <main id="menu" tabIndex={-1} className="outline-none relative z-10 -mt-8 scroll-mt-14 rounded-t-[32px] bg-bg pt-5 shadow-[0_-24px_60px_-20px_rgba(0,0,0,0.5)]">
        <div className="mx-auto min-h-[70svh] max-w-[1440px] px-4 sm:px-8">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 pb-2 pt-1 text-[15px] font-medium text-text-secondary">
            {settings.acceptingOrders ? (
              <>
                <span className="inline-flex items-center gap-2"><ClockIcon className="h-5 w-5 text-accent-fg" />Usually {settings.etaMinMinutes} to {settings.etaMaxMinutes} minutes</span>
                <span>Delivery {formatPKR(settings.deliveryFee)}, pickup free</span>
              </>
            ) : (
              <p role="status" className="w-full rounded-[18px] bg-mustard px-4 py-3 font-bold text-[#2A0812] [overflow-wrap:anywhere]">{settings.closedMessage || 'We are not taking orders right now. You can still look around.'}</p>
            )}
          </div>

          {all.length > 0 && <CategoryBar categories={shown} query={query} onQuery={setQuery} resultCount={resultCount} />}

          <div className="pt-4">
            {loading && !data ? (
              <><SlowLoadingHint /><MenuSkeleton /></>
            ) : error && !data ? (
              <ErrorState error={error} onRetry={() => refetch()} />
            ) : all.length === 0 ? (
              <p className="py-24 text-center text-lg text-text-secondary">The menu is being updated. Please check back shortly.</p>
            ) : resultCount === 0 ? (
              <div className="py-20 text-center">
                <p className="text-2xl font-bold [overflow-wrap:anywhere]">No dish called “{deferredQuery.trim()}”</p>
                <p className="mb-6 mt-2 text-text-secondary">Try a shorter word, or go back to the full menu.</p>
                <button type="button" onClick={() => setQuery('')} className="btn btn-primary">Show the full menu</button>
              </div>
            ) : (
              <>
                {!deferredQuery && <OrderAgain />}
                <div className="space-y-16 sm:space-y-24">
                  {shown.map((cat) => {
                    const banner = deferredQuery ? undefined : categoryBanners[cat.name]
                    const compact = /drink/i.test(cat.name)
                    return (
                      <Fragment key={cat.id}>
                        <section id={`section-${cat.id}`} aria-labelledby={`heading-${cat.id}`} className="scroll-mt-[132px] md:scroll-mt-[140px]">
                          {banner
                            ? <CategoryBanner name={cat.name} headingId={`heading-${cat.id}`} {...banner} />
                            : <h2 id={`heading-${cat.id}`} className="mb-5 font-display text-4xl sm:mb-7 sm:text-6xl">{cat.name}</h2>}
                          <div className={compact ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3' : 'grid grid-cols-2 gap-x-3.5 gap-y-8 sm:gap-x-6 sm:gap-y-11 md:grid-cols-3 lg:grid-cols-4'}>
                            {cat.menuItems.map((dish) => (
                              <DishCard key={dish.id} dish={dish} compact={compact} quantity={quantityByDish[dish.id] ?? 0} onOpen={open} onAdd={add} onQuantity={setQuantity} />
                            ))}
                          </div>
                        </section>
                        {!deferredQuery && cat.id === lastPizzas && pizzas.filter((p) => p.available).length > 1 && <SpinTable pizzas={pizzas} onAdd={add} />}
                      </Fragment>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        </div>
        <Footer />
      </main>

      <DishSheet dish={openDish} categoryName={all.find((c) => c.menuItems.some((m) => m.id === openDish?.id))?.name} onClose={close} onAdd={addFromSheet} />
    </div>
  )
}

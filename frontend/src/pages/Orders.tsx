import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useQuery } from '@apollo/client/react'
import { Link } from 'react-router-dom'
import ActiveOrder from '../components/account/ActiveOrder'
import DeviceOrders from '../components/account/DeviceOrders'
import FindOrderHelp from '../components/account/FindOrderHelp'
import PastOrder from '../components/account/PastOrder'
import { isActive } from '../components/account/orderInfo'
import { readRecentOrders } from '../components/account/recentOrders'
import DishPhoto from '../components/DishPhoto'
import Footer from '../components/Footer'
import Header from '../components/Header'
import RisingTitle from '../components/motion/RisingTitle'
import { useReveal } from '../components/motion/reveal'
import { EmptyState, ErrorState, ListSkeleton, SlowLoadingHint } from '../components/StatusViews'
import { heroDishes } from '../config/brand'
import { useAuth } from '../context/AuthContext'
import { GET_MY_ORDERS } from '../graphql/queries'
import { usePageTitle } from '../hooks/usePageTitle'
import { useSocketEvent, useTrackRooms } from '../hooks/useSocket'
import { SPRING } from '../lib/motion'
import type { Order } from '../types'

const PAGE = 10
const NO_ORDERS: Order[] = []

export default function Orders() {
  const { user } = useAuth()
  usePageTitle(user ? 'Your orders' : 'Track your order')
  return (
    <div className="bg-bg">
      <Header />
      <main className="mx-auto min-h-[calc(100svh-72px)] max-w-[1040px] px-4 pt-6 sm:px-8 sm:pt-10">
        <RisingTitle text={user ? 'Your orders' : 'Track your order'} className="mb-6 font-display text-[min(2.6rem,9.6vw)] sm:mb-9 sm:text-6xl" />
        {user ? <MyOrders key={user.id} /> : <GuestOrders />}
      </main>
      <Footer />
    </div>
  )
}

function MyOrders() {
  const { data, loading, error, refetch } = useQuery<{ myOrders: Order[] }>(GET_MY_ORDERS, { fetchPolicy: 'cache-and-network' })
  const [shown, setShown] = useState(PAGE)
  const [onDevice] = useState(readRecentOrders)
  const orders = data?.myOrders ?? NO_ORDERS
  const active = orders.filter(isActive)
  const past = orders.filter((o) => !isActive(o))
  // Ordered as a guest on this device before logging in: not in the account, but still theirs to follow.
  const mine = new Set(orders.map((o) => o.trackingToken))
  const asGuest = data ? onDevice.filter((o) => !o.account && !mine.has(o.token)) : []

  useTrackRooms(active.map((o) => o.trackingToken))
  useSocketEvent('orderUpdated', () => { refetch() })
  // Catch up on anything missed while the connection was down.
  useSocketEvent('connect', () => { refetch() })

  if (loading && !data) return <><SlowLoadingHint /><ListSkeleton rows={3} className="h-36" /></>
  if (error && !data) return <ErrorState error={error} onRetry={() => refetch()} />

  return (
    <>
      {orders.length === 0 && asGuest.length === 0 && (
        <EmptyState title="No orders yet" description="Your orders will be listed here, so you can follow them and order them again." action={<Link to="/" className="btn btn-primary">See the menu</Link>} />
      )}
      {active.length > 0 && (
        <section aria-labelledby="active-orders" className="mb-12">
          <h2 id="active-orders" className="sr-only">On the go</h2>
          <ul className="space-y-3">
            <AnimatePresence initial={false}>
              {active.map((o) => (
                <motion.li key={o.id} layout="position" exit={{ opacity: 0, transition: { duration: 0.2 } }} transition={SPRING}><ActiveOrder order={o} /></motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </section>
      )}
      {past.length > 0 && (
        <section aria-labelledby="past-orders" className="mb-12">
          <h2 id="past-orders" className="border-b border-border pb-3 text-2xl font-extrabold">Past orders</h2>
          <ul>{past.slice(0, shown).map((o) => <PastOrderRow key={o.id} order={o} />)}</ul>
          {past.length > shown && (
            <button type="button" onClick={() => setShown((n) => n + PAGE)} className="btn btn-secondary mt-6 w-full sm:w-auto">Show older orders</button>
          )}
        </section>
      )}
      {asGuest.length > 0 && (
        <section aria-labelledby="guest-orders">
          <h2 id="guest-orders" className="text-2xl font-extrabold">Ordered on this device as a guest</h2>
          <p className="mb-4 mt-1 text-text-secondary">These are not saved to your account.</p>
          <DeviceOrders orders={asGuest} />
        </section>
      )}
    </>
  )
}

function PastOrderRow({ order }: { order: Order }) {
  const row = useRef<HTMLLIElement>(null)
  useReveal(row, `past-${order.id}`)
  return <li ref={row}><PastOrder order={order} /></li>
}

function GuestOrders() {
  const [onDevice] = useState(readRecentOrders)
  if (onDevice.length === 0) {
    return (
      <div className="items-center gap-16 lg:grid lg:grid-cols-[1fr_20rem]">
        <div>
          <p className="text-lg text-text-secondary">There are no orders saved on this device.</p>
          <h2 className="mt-6 text-2xl font-extrabold">How to find yours</h2>
          <div className="mt-2"><FindOrderHelp /></div>
          <Link to="/" className="btn btn-secondary mt-3">See the menu</Link>
        </div>
        <DishPhoto url={heroDishes[2].image} alt="" size={320} shape="disc" className="shadow-[0_24px_48px_-16px_rgba(0,0,0,0.6)] max-lg:hidden" />
      </div>
    )
  }
  return (
    <>
      <section aria-labelledby="device-orders"><h2 id="device-orders" className="sr-only">Orders from this device</h2><DeviceOrders orders={onDevice} /></section>
      <section aria-labelledby="other-order" className="mt-14">
        <h2 id="other-order" className="text-2xl font-extrabold">Looking for another order?</h2>
        <FindOrderHelp />
      </section>
    </>
  )
}

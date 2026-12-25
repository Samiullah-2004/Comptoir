import { useEffect, useEffectEvent, useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { forgetNote } from '../components/checkout/checkoutForm'
import { cartFingerprint, forgetPendingOrder, readPendingOrder } from '../components/checkout/pendingOrder'
import Footer from '../components/Footer'
import Header from '../components/Header'
import { EmptyState, ErrorState, SlowLoadingHint } from '../components/StatusViews'
import OrderDetails from '../components/track/OrderDetails'
import OrderPass from '../components/track/OrderPass'
import StatusStage from '../components/track/StatusStage'
import UnpaidActions from '../components/track/UnpaidActions'
import { describe, etaOf, isFinished, isUnpaidCard } from '../components/track/orderStatus'
import { useNow } from '../components/track/useNow'
import { usePaymentConfirmation } from '../components/track/usePaymentConfirmation'
import { brand } from '../config/brand'
import { useCart } from '../context/CartContext'
import { TRACK_ORDER } from '../graphql/queries'
import { usePageTitle } from '../hooks/usePageTitle'
import { useSocketConnected, useSocketEvent, useTrackRooms } from '../hooks/useSocket'
import { useStoreSettings } from '../hooks/useStoreSettings'
import { statusLabel, type Order } from '../types'

const POLL_MS = 20_000

export default function Track() {
  const { token = '' } = useParams()
  const connected = useSocketConnected()
  const [settled, setSettled] = useState(false)
  const { data, previousData, loading, error, refetch } = useQuery<{ trackOrder: Order | null }>(TRACK_ORDER, {
    variables: { token },
    fetchPolicy: 'cache-and-network',
    // The live connection does the work. This only covers for it while it is down.
    pollInterval: settled || connected ? 0 : POLL_MS,
  })
  // Each new try clears `error`. Hold on to it, or the page flickers between message and skeleton.
  const [failure, setFailure] = useState<unknown>(null)
  if (error && error !== failure) setFailure(error)
  if (data && failure) setFailure(null)
  const order = (data ?? previousData)?.trackOrder
  if (order && settled !== isFinished(order)) setSettled(isFinished(order))

  useTrackRooms(token ? [token] : [])
  useSocketEvent<{ token: string }>('orderUpdated', (event) => { if (event.token === token) refetch().catch(() => {}) })
  // Anything that happened while we were away was not sent to us.
  useSocketEvent('connect', () => { refetch().catch(() => {}) })
  usePageTitle(order ? titleFor(order) : 'Track your order')

  if (order) return <TrackedOrder key={order.id} order={order} connected={connected} />

  return (
    <div className="min-h-svh bg-bg">
      <Header />
      <main>
        {failure ? (
          <ErrorState page error={failure} onRetry={() => refetch()} />
        ) : loading && !data ? (
          <div role="status" aria-label="Loading your order" className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 py-10 sm:px-8 lg:grid-cols-2">
            <div>
              <SlowLoadingHint />
              <div className="skeleton h-8 w-36 rounded-full" />
              <div className="skeleton mt-6 h-14 w-full max-w-md rounded-full" />
              <div className="skeleton mt-4 h-6 w-2/3 rounded-full" />
            </div>
            <div className="skeleton mx-auto aspect-square w-[min(76vw,440px)] rounded-full" />
          </div>
        ) : (
          <EmptyState
            page
            title="We can’t find that order"
            description={`The link may be cut short or mistyped. Call us on ${brand.phone.display} and we will look it up.`}
            action={
              <div className="flex flex-col gap-3">
                <a href={brand.phone.href} className="btn btn-primary">Call the restaurant</a>
                <Link to="/" className="btn btn-secondary">See the menu</Link>
              </div>
            }
          />
        )}
      </main>
    </div>
  )
}

/** Short and first, so a background tab says what matters. */
function titleFor(order: Order) {
  if (isUnpaidCard(order)) return `Not paid yet, order ${order.orderNumber}`
  return `${statusLabel(order.status, order.fulfilment)}, order ${order.orderNumber}`
}

function TrackedOrder({ order, connected }: { order: Order; connected: boolean }) {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const [justPlaced] = useState(() => (location.state as { justPlaced?: boolean } | null)?.justPlaced === true)
  const { items, clearCart } = useCart()
  const settings = useStoreSettings()
  const now = useNow()
  const unpaid = isUnpaidCard(order)
  const { phase, checking, checkNow } = usePaymentConfirmation(order.trackingToken, unpaid && params.get('payment') === 'success')

  // The kitchen has it, so the cart it came from has done its job.
  const settleCart = useEffectEvent(() => {
    const pending = readPendingOrder()
    if (pending?.token !== order.trackingToken) return
    if (pending.cart === cartFingerprint(items)) clearCart()
    forgetPendingOrder()
    forgetNote()
  })
  useEffect(() => { if (order.placedAt) settleCart() }, [order.placedAt])

  // ?payment= only matters until the server has answered. Dropping it also drops
  // the "just placed" state, so a reload does not replay the arrival.
  const spent = phase === null && (params.has('payment') || justPlaced)
  const tidyUrl = useEffectEvent(() => {
    setParams((p) => { p.delete('payment'); return p }, { replace: true, preventScrollReset: true })
  })
  useEffect(() => { if (spent) tidyUrl() }, [spent])

  const { title, detail } = phase === 'confirming'
    ? { title: 'Confirming your payment', detail: 'This takes a few seconds. You can leave this page open.' }
    : phase === 'slow'
      ? { title: 'Still waiting for your payment', detail: 'Banks can take a few minutes to answer. If you have paid, do not pay again: this page keeps checking and will update by itself.' }
      : describe(order, etaOf(order, settings.etaMinMinutes, settings.etaMaxMinutes), now)

  return (
    <div className="min-h-svh bg-bg">
      <Header />
      <main>
        <StatusStage order={order} title={title} detail={detail} connected={connected} justPlaced={justPlaced} waiting={phase !== null}>
          {phase === 'slow' ? (
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
              <button type="button" onClick={checkNow} disabled={checking} className="btn bg-mustard text-lg text-[#2A0812] hover:bg-[#F6C658]">{checking ? 'Checking' : 'Check again now'}</button>
              <button type="button" onClick={() => setParams({}, { replace: true })} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">I did not finish paying</button>
            </div>
          ) : unpaid && !phase && <UnpaidActions order={order} />}
        </StatusStage>
        <OrderDetails order={order} />
        {order.placedAt && order.status !== 'CANCELLED' && <OrderPass order={order} />}
      </main>
      <Footer />
    </div>
  )
}

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { useMutation, useQuery } from '@apollo/client/react'
import { Link, useNavigate } from 'react-router-dom'
import { rememberRecentOrder } from '../components/account/recentOrders'
import { attemptKey, finishAttempt, isWhatWasSent, orderedLines } from '../components/checkout/attempt'
import ChoiceCard from '../components/checkout/ChoiceCard'
import Field from '../components/checkout/Field'
import { AddMoreLink, CompactSummary, SummaryLines, SummaryTotals } from '../components/checkout/OrderSummary'
import SubmitPanel from '../components/checkout/SubmitPanel'
import { forgetNote, LIMITS, loadForm, saveForm, validate, type CheckoutForm, type FieldName } from '../components/checkout/checkoutForm'
import { forgetPendingOrder, readPendingOrder, rememberPendingOrder } from '../components/checkout/pendingOrder'
import { usePaymentRedirect } from '../components/checkout/usePaymentRedirect'
import Header from '../components/Header'
import Collapse from '../components/motion/Collapse'
import RisingTitle from '../components/motion/RisingTitle'
import PriceChanges from '../components/PriceChanges'
import { EmptyState } from '../components/StatusViews'
import { CardIcon, CashIcon, ChevronIcon, ClockIcon, PinIcon, ScooterIcon, StoreIcon } from '../components/icons'
import { brand } from '../config/brand'
import { useAuth } from '../context/AuthContext'
import { useCart, type CartLine } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import { PLACE_ORDER } from '../graphql/mutations'
import { GET_CATEGORIES, GET_STORE_SETTINGS, TRACK_ORDER } from '../graphql/queries'
import { useCartCheck } from '../hooks/useCartCheck'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { usePageTitle } from '../hooks/usePageTitle'
import { useSocketEvent } from '../hooks/useSocket'
import { useStoreSettings } from '../hooks/useStoreSettings'
import { friendlyError } from '../lib/errors'
import { glideToElement } from '../lib/glide'
import { formatPKR } from '../lib/pricing'
import type { Category, Order } from '../types'

const FIELD_ORDER: FieldName[] = ['name', 'phone', 'area', 'address']
const CLOSED = 'We are not taking orders right now. Your order is saved for later.'

export default function Checkout() {
  const cart = useCart()
  const { user } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const wide = useMediaQuery('(min-width: 1024px)')
  const settings = useStoreSettings()
  const [form, setForm] = useState(() => loadForm(user?.name))
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The cart empties as the order goes through; keep showing what was ordered until the page is gone.
  const [placed, setPlaced] = useState<CartLine[] | null>(null)
  const [placeOrder, { loading: placing }] = useMutation<{ placeOrder: { order: Order; checkoutUrl: string | null } }>(PLACE_ORDER)
  const { leaving, leave } = usePaymentRedirect()
  const sending = useRef(false)
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => { here.current = false }
  }, [])
  usePageTitle('Checkout')

  // Settings and prices can be minutes old by the time someone gets here, so ask again.
  const { refetch: refetchSettings } = useQuery(GET_STORE_SETTINGS, { fetchPolicy: 'cache-and-network' })
  const { data: menu, refetch: refetchMenu } = useQuery<{ categories: Category[] }>(GET_CATEGORIES, { fetchPolicy: 'cache-and-network' })
  const refresh = () => { refetchMenu().catch(() => {}); refetchSettings().catch(() => {}) }
  useSocketEvent('menuUpdated', refresh)
  useSocketEvent('connect', refresh)

  useEffect(() => saveForm(form), [form])

  const lines = placed ?? cart.items
  const { priceChanges, soldOut } = useCartCheck(menu?.categories)

  const payment = settings.cardPaymentsEnabled ? form.payment : 'CASH'
  const delivery = form.fulfilment === 'DELIVERY'
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0)
  const deliveryFee = delivery ? settings.deliveryFee : 0
  const tax = Math.round(subtotal * settings.taxRate)
  const totals = { subtotal, deliveryFee, tax, taxRate: settings.taxRate, total: subtotal + deliveryFee + tax }
  const errors = submitted ? validate(form) : {}
  const time = `${settings.etaMinMinutes} to ${settings.etaMaxMinutes} minutes`

  function set<K extends keyof CheckoutForm>(key: K, value: CheckoutForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
    setError(null)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (sending.current || leaving) return
    setSubmitted(true)
    setError(null)
    const wrong = validate(form)
    const first = FIELD_ORDER.find((name) => wrong[name])
    if (first) {
      const el = document.getElementById(first)
      el?.focus({ preventScroll: true })
      glideToElement(el, 'center')
      return
    }

    sending.current = true
    const pending = readPendingOrder()
    const sent = { lines, fulfilment: form.fulfilment, payment }
    try {
      const { data } = await placeOrder({
        variables: {
          input: {
            items: lines.map(({ menuItemId, quantity, note }) => ({ menuItemId, quantity, note: note || null })),
            fulfilment: form.fulfilment,
            paymentMethod: payment,
            contactName: form.name.trim(),
            phone: form.phone.trim(),
            area: delivery ? form.area : null,
            address: delivery ? form.address.trim() : null,
            notes: form.notes.trim() || null,
            replacesToken: pending?.token ?? null,
            clientKey: attemptKey(),
          },
        },
        // The tracking page can then open complete, without asking again.
        update: (cache, { data: result }) => {
          const order = result?.placeOrder.order
          if (order) cache.writeQuery({ query: TRACK_ORDER, variables: { token: order.trackingToken }, data: { trackOrder: order } })
        },
      })
      const { order, checkoutUrl } = data!.placeOrder
      finishAttempt()
      const token = order.trackingToken
      const alreadyPaid = token === pending?.token && !checkoutUrl
      const ordered = orderedLines(order)
      rememberRecentOrder({ token, orderNumber: order.orderNumber, account: !!user })

      if (order.placedAt) {
        // Until the page is gone, keep showing what was ordered.
        setPlaced(lines)
        forgetPendingOrder()
        cart.removeOrdered(ordered)
        forgetNote()
      } else {
        // The cart stays until the payment is confirmed, so backing out of Stripe loses nothing.
        rememberPendingOrder(token, ordered)
      }

      // They went on browsing while this was under way. Tell them, but do not drag them back.
      if (!here.current) {
        toast(order.placedAt ? `Order ${order.orderNumber} is placed` : `Order ${order.orderNumber} is waiting for your payment`, {
          duration: 10_000, action: { label: order.placedAt ? 'Follow it' : 'Pay now', onClick: () => navigate(`/track/${token}`) },
        })
        return
      }
      if (alreadyPaid) {
        toast('You already paid for this order, so we did not charge you again', { tone: 'info', duration: 7000 })
      } else if (!isWhatWasSent(order, sent)) {
        toast('Your first try did go through. This is that order', { tone: 'info', duration: 9000 })
      } else if (checkoutUrl) {
        leave(checkoutUrl)
        return
      } else if (Math.round(order.total) !== totals.total) {
        toast(`A price just changed. Your total is ${formatPKR(order.total)}`, { tone: 'info', duration: 8000 })
      }
      navigate(`/track/${token}`, { replace: true, state: { justPlaced: !alreadyPaid } })
    } catch (err) {
      const code = CombinedGraphQLErrors.is(err) ? err.errors[0]?.extensions?.code : 'NO_ANSWER'
      if (code === 'NO_ANSWER' || code === 'SERVICE_UNAVAILABLE' || code === 'INTERNAL_SERVER_ERROR') {
        setError('We lost touch with the kitchen before we got an answer. Press the button again. If your order did go through, we will not make it twice.')
        return
      }
      finishAttempt()
      const message = friendlyError(err, 'Your order did not go through. Please try again.')
      setError(code === 'ITEM_UNAVAILABLE' ? `${message}. Remove it to place your order.` : message)
      // Something we showed was out of date: fetch it again so the page explains itself.
      refresh()
    } finally {
      sending.current = false
    }
  }

  if (lines.length === 0) {
    return (
      <div className="min-h-svh bg-bg">
        <Header />
        <main className="flex min-h-[75svh] items-center justify-center">
          <EmptyState page title="Nothing to check out yet" description="Pick something from the menu and it will be waiting here." action={<Link to="/" className="btn btn-primary">See the menu</Link>} />
        </main>
      </div>
    )
  }

  const submitPanel = (
    <SubmitPanel
      payment={payment} total={totals.total} busy={placing ? 'placing' : leaving ? 'leaving' : null} error={error} soldOut={soldOut}
      closedMessage={settings.acceptingOrders ? null : settings.closedMessage || CLOSED}
    />
  )

  return (
    <div className="min-h-svh bg-bg">
      <Header />
      <form onSubmit={submit} noValidate>
        {/* What was sent is what will be cooked, so nothing can change until there is an answer. */}
        <fieldset disabled={placing || !!leaving} className="contents">
        <main className="mx-auto grid max-w-[1200px] gap-x-14 px-4 pb-48 pt-4 sm:px-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:pb-24 lg:pt-8 xl:gap-x-20">
          <div className="mx-auto w-full max-w-[680px] lg:mx-0">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 sm:mb-8">
              <RisingTitle text="Checkout" className="font-display text-[2.6rem] sm:text-6xl" />
              {!user && (
                <p className="text-text-secondary">
                  Have an account?{' '}
                  <Link to="/login?next=/checkout" state={{ from: '/checkout' }} className="inline-flex min-h-11 items-center font-bold text-accent-fg underline underline-offset-4">Log in</Link>
                </p>
              )}
            </div>

            <PriceChanges changes={priceChanges} className="mb-6" />

            {!wide && <div className="mb-9"><CompactSummary lines={lines} totals={totals} fulfilment={form.fulfilment} /></div>}

            <fieldset>
              <legend className="mb-4 text-2xl font-bold">How would you like it?</legend>
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <ChoiceCard name="fulfilment" value="DELIVERY" checked={delivery} onSelect={() => set('fulfilment', 'DELIVERY')} icon={<ScooterIcon className="h-6 w-6" />} title="Delivery">
                  <span className="block">{settings.deliveryFee ? formatPKR(settings.deliveryFee) : 'Free'}</span>
                  <span className="block">{time}</span>
                </ChoiceCard>
                <ChoiceCard name="fulfilment" value="PICKUP" checked={!delivery} onSelect={() => set('fulfilment', 'PICKUP')} icon={<StoreIcon className="h-6 w-6" />} title="Pickup">
                  <span className="block">Free</span>
                  <span className="block">{time}</span>
                </ChoiceCard>
              </div>
            </fieldset>

            <Collapse open={!delivery}>
              <address className="flex pt-5 flex-wrap items-center gap-x-8 gap-y-1 not-italic">
                <a href={brand.mapUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2.5 font-semibold underline decoration-border underline-offset-4 hover:decoration-accent-fg">
                  <PinIcon className="text-accent-fg" />{brand.address}<span className="sr-only"> (opens the map)</span>
                </a>
                <span className="inline-flex min-h-11 items-center gap-2.5 text-text-secondary"><ClockIcon className="text-accent-fg" />{brand.hours}</span>
              </address>
            </Collapse>

            <fieldset className="mt-11">
              <legend className="mb-4 text-2xl font-bold">{delivery ? 'Where should we bring it?' : 'Who is collecting?'}</legend>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="name" label="Name" error={errors.name}>
                  {(control) => <input {...control} value={form.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" maxLength={LIMITS.name} required className="input-field" />}
                </Field>
                <Field id="phone" label="Mobile number" error={errors.phone} hint={delivery ? 'The rider calls this number.' : 'We only call about this order.'}>
                  {(control) => <input {...control} type="tel" inputMode="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="tel" maxLength={LIMITS.phone} placeholder="0300 1234567" required className="input-field" />}
                </Field>
                <Collapse open={delivery} className="-mt-5 sm:col-span-2">
                  <div className="grid gap-5 pt-5 sm:grid-cols-2">
                    <Field id="area" label="Area" error={errors.area}>
                      {(control) => (
                        <div className="relative">
                          <select {...control} value={form.area} onChange={(e) => set('area', e.target.value)} required className={`input-field appearance-none pr-11 ${form.area ? '' : 'text-text-secondary'}`}>
                            <option value="" disabled>Choose your area</option>
                            {brand.deliveryAreas.map((area) => <option key={area} value={area}>{area}</option>)}
                          </select>
                          <ChevronIcon className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 rotate-90 text-accent-fg" />
                        </div>
                      )}
                    </Field>
                    <Field id="address" label="Address" error={errors.address} className="sm:col-span-2">
                      {(control) => <input {...control} value={form.address} onChange={(e) => set('address', e.target.value)} autoComplete="street-address" maxLength={LIMITS.address} placeholder="House or flat number, street, landmark" required className="input-field" />}
                    </Field>
                  </div>
                </Collapse>
                <Field id="notes" label={delivery ? 'Note for the rider or kitchen' : 'Note for the kitchen'} optional className="sm:col-span-2">
                  {(control) => <textarea {...control} value={form.notes} onChange={(e) => set('notes', e.target.value)} maxLength={LIMITS.notes} rows={2} placeholder={delivery ? 'Ring the bell twice, gate on the left' : 'I will be there at half past eight'} className="input-field block resize-y" />}
                </Field>
              </div>
            </fieldset>

            <fieldset className="mt-11">
              <legend className="mb-4 text-2xl font-bold">How would you like to pay?</legend>
              <div className={`grid gap-3 sm:gap-4 ${settings.cardPaymentsEnabled ? 'grid-cols-2' : ''}`}>
                <ChoiceCard name="payment" value="CASH" checked={payment === 'CASH'} onSelect={() => set('payment', 'CASH')} icon={<CashIcon className="h-6 w-6" />} title={delivery ? 'Cash on delivery' : 'Cash at pickup'}>
                  {delivery ? 'Pay the rider when your food arrives' : 'Pay at the counter when you collect'}
                </ChoiceCard>
                {settings.cardPaymentsEnabled && (
                  <ChoiceCard name="payment" value="CARD" checked={payment === 'CARD'} onSelect={() => set('payment', 'CARD')} icon={<CardIcon className="h-6 w-6" />} title="Card">
                    Pay now on a secure Stripe page
                  </ChoiceCard>
                )}
              </div>
            </fieldset>
          </div>

          {/* Torn off along the bottom like the ticket it becomes. */}
          {wide && (
            <aside aria-label="Your order" className="sticky top-[calc(var(--header-h,72px)+12px)] flex max-h-[calc(100dvh-var(--header-h,72px)-36px)] flex-col self-start rounded-t-[28px] bg-surface pb-10 [mask:radial-gradient(9px_at_50%_100%,transparent_96%,#000)_0_0/28px_100%]">
              <div className="flex shrink-0 items-center justify-between px-6 pt-4">
                <h2 className="text-xl font-bold">Your order</h2>
                <AddMoreLink />
              </div>
              <div className="min-h-0 overflow-y-auto overscroll-contain px-6"><SummaryLines lines={lines} /></div>
              <div className="shrink-0 border-t border-border px-6 pt-5">
                <SummaryTotals totals={totals} fulfilment={form.fulfilment} />
                <div className="mt-5">{submitPanel}</div>
              </div>
            </aside>
          )}
        </main>
        {!wide && (
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:px-8">
            <div className="mx-auto max-w-[680px]">{submitPanel}</div>
          </div>
        )}
        </fieldset>
      </form>
    </div>
  )
}

import { useMutation } from '@apollo/client/react'
import { useNavigate } from 'react-router-dom'
import { useCart, type CartLine } from '../../context/CartContext'
import { useToast } from '../../context/ToastContext'
import { RETRY_PAYMENT, SWITCH_TO_CASH } from '../../graphql/mutations'
import { useStoreSettings } from '../../hooks/useStoreSettings'
import { friendlyError } from '../../lib/errors'
import { formatPKR } from '../../lib/pricing'
import type { Order } from '../../types'
import { orderedLines } from '../checkout/attempt'
import { cartFingerprint, rememberPendingOrder } from '../checkout/pendingOrder'
import { usePaymentRedirect } from '../checkout/usePaymentRedirect'
import { AlertIcon } from '../icons'
import CancelOrder from './CancelOrder'

/** The customer left Stripe without paying. Every way forward, best one first. */
export default function UnpaidActions({ order }: { order: Order }) {
  const token = order.trackingToken
  const { items, replaceCart } = useCart()
  const { toast } = useToast()
  const navigate = useNavigate()
  const { cardPaymentsEnabled } = useStoreSettings()
  const { leaving, leave } = usePaymentRedirect()
  const [retry, retrying] = useMutation<{ retryPayment: { url: string } }>(RETRY_PAYMENT, { variables: { token } })
  const [toCash, switching] = useMutation(SWITCH_TO_CASH, { variables: { token } })
  const busy = retrying.loading || switching.loading || leaving
  const error = retrying.error ?? switching.error

  function payNow() {
    switching.reset()
    retry().then(({ data }) => { if (data) leave(data.retryPayment.url) }, () => {})
  }

  function payCash() {
    retrying.reset()
    toCash().catch(() => {})
  }

  function changeOrder() {
    const lines: CartLine[] = orderedLines(order).map((line, i) => {
      const { name, price, imageUrl } = order.items[i].menuItem
      return { ...line, name, price, imageUrl }
    })
    // Checkout works on the cart, so the cart has to hold this order.
    if (cartFingerprint(items) !== cartFingerprint(lines)) {
      const before = items
      replaceCart(lines)
      if (before.length > 0) {
        toast(`Your cart now holds order ${order.orderNumber}`, { tone: 'info', duration: 9000, action: { label: 'Undo', onClick: () => replaceCart(before) } })
      }
    }
    // Whatever they order next takes the place of this one.
    rememberPendingOrder(token, lines)
    navigate('/checkout')
  }

  return (
    <div className="mt-6 max-w-lg">
      <div role="alert">
        {error && <p className="mb-4 flex items-start gap-2 font-semibold"><AlertIcon className="mt-0.5 text-mustard" />{friendlyError(error)}</p>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {cardPaymentsEnabled && (
          <button type="button" onClick={payNow} disabled={busy} className="btn bg-mustard text-lg text-[#2A0812] hover:bg-[#F6C658]">
            {retrying.loading || leaving ? 'Opening secure payment' : `Pay ${formatPKR(order.total)} now`}
          </button>
        )}
        <button type="button" onClick={payCash} disabled={busy} className={`btn text-lg ${cardPaymentsEnabled ? 'border-[1.5px] border-cream/45 hover:bg-cream/10' : 'bg-mustard text-[#2A0812] hover:bg-[#F6C658]'}`}>
          {switching.loading ? 'Switching to cash' : 'Pay cash instead'}
        </button>
      </div>
      <div className="mt-2 flex gap-7">
        <button type="button" onClick={changeOrder} disabled={busy} className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">Change order</button>
        <CancelOrder order={order} />
      </div>
    </div>
  )
}

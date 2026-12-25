import { useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { CANCEL_MY_ORDER } from '../../graphql/mutations'
import { friendlyError } from '../../lib/errors'
import type { Order } from '../../types'
import Sheet from '../Sheet'

/** A quiet text button that asks once more before it does anything. */
export default function CancelOrder({ order, className = '' }: { order: Order; className?: string }) {
  const [open, setOpen] = useState(false)
  const [cancel, { loading, error, reset }] = useMutation(CANCEL_MY_ORDER, { variables: { token: order.trackingToken } })

  function confirm() {
    cancel().then(() => setOpen(false), () => {})
  }

  return (
    <>
      <button type="button" onClick={() => { reset(); setOpen(true) }} className={`inline-flex min-h-11 items-center font-bold underline underline-offset-4 ${className}`}>Cancel order</button>
      <Sheet
        open={open} onClose={() => setOpen(false)} title="Cancel this order?" side="center"
        footer={
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setOpen(false)} className="btn btn-primary px-3!">Keep my order</button>
            <button type="button" onClick={confirm} disabled={loading} className="btn btn-secondary px-3!">{loading ? 'Cancelling' : 'Cancel order'}</button>
          </div>
        }
      >
        <div className="px-5 pb-6 sm:px-6">
          <p className="text-text-secondary">Order {order.orderNumber} will not be made, and you will not be charged.</p>
          <p role="alert" className="mt-3 font-semibold empty:hidden">{error ? friendlyError(error) : ''}</p>
        </div>
      </Sheet>
    </>
  )
}

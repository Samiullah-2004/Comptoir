import { useEffect, useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { CONFIRM_PAYMENT } from '../../graphql/mutations'
import type { Order } from '../../types'

const WAITS = [1500, 2500, 4000, 6000]
const SLOW_WAIT = 20_000

/**
 * Coming back from Stripe proves nothing, so ask the server until it says the
 * order is paid. The answer lands in the Apollo cache, which updates the page
 * and ends this loop by turning `active` off.
 */
export function usePaymentConfirmation(token: string, active: boolean) {
  const [slow, setSlow] = useState(false)
  const [confirm, { loading }] = useMutation<{ confirmPayment: Order }>(CONFIRM_PAYMENT)

  useEffect(() => {
    if (!active) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    async function ask(attempt: number) {
      const paid = await confirm({ variables: { token } })
        .then((r) => r.data?.confirmPayment.paymentStatus === 'PAID', () => false)
      if (stopped || paid) return
      if (attempt >= WAITS.length) setSlow(true)
      timer = setTimeout(ask, WAITS[attempt] ?? SLOW_WAIT, attempt + 1)
    }
    timer = setTimeout(ask, 0, 0)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [active, token, confirm])

  return {
    phase: active ? (slow ? 'slow' as const : 'confirming' as const) : null,
    checking: loading,
    checkNow: () => { confirm({ variables: { token } }).catch(() => {}) },
  }
}

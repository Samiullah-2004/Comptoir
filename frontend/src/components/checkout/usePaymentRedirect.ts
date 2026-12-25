import { useCallback, useEffect, useState } from 'react'

/** Long enough for a slow connection, short enough that nobody is stuck with a dead button. */
const GIVE_UP_MS = 15_000

/** Sends the customer to Stripe, and recovers if they press Back or the page never opens. */
export function usePaymentRedirect() {
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if (!leaving) return
    const reset = () => setLeaving(false)
    // Back from Stripe can restore this page exactly as it was, button still busy.
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) reset() }
    window.addEventListener('pageshow', onShow)
    const t = setTimeout(reset, GIVE_UP_MS)
    return () => {
      window.removeEventListener('pageshow', onShow)
      clearTimeout(t)
    }
  }, [leaving])

  const leave = useCallback((url: string) => {
    setLeaving(true)
    window.location.assign(url)
  }, [])

  return { leaving, leave }
}

import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import { useAuth } from '../../../context/AuthContext'
import type { Order } from '../../../types'
import { RING_AFTER, RING_EVERY_MS } from './flow'
import { playChime, sinceChime, useOrderSound } from './orderSound'
import { useAnyOlderThan } from './time'

type Ids = ReadonlySet<string>

interface Told {
  /** Every order seen so far. Null until the first list has arrived. */
  known: Ids | null
  /** Arrived since then, and the highlight on the board has not played yet. */
  fresh: Ids
  silenced: Ids
}

const NOTHING: Told = { known: null, fresh: new Set(), silenced: new Set() }

// Every tab mounts its own layout, so what staff were told has to outlive it.
// It belongs to one login: the next one starts clean.
let memory = { token: null as string | null, told: NOTHING }
const recall = (token: string | null) => (memory.token === token ? memory.told : NOTHING)

/** One announcement per arrival, then a chime every 30 seconds until the order is started or silenced. */
export function useOrderAlerts(orders: Order[] | undefined, waiting: Order[], onArrival: (arrived: Order[]) => void) {
  const { token } = useAuth()
  const [told, setTold] = useState(() => recall(token))
  const { known, fresh, silenced } = told

  if (orders && (!known || orders.some((o) => !known.has(o.id)))) {
    const arrived = known ? waiting.filter((o) => !known.has(o.id)) : []
    setTold({
      ...told,
      known: new Set([...(known ?? []), ...orders.map((o) => o.id)]),
      fresh: new Set([...fresh, ...arrived.map((o) => o.id)]),
    })
  }

  const announce = useEffectEvent((ids: Ids) => {
    playChime()
    onArrival(waiting.filter((o) => ids.has(o.id)))
  })
  useEffect(() => {
    const before = recall(token).fresh
    memory = { token, told }
    const arrived = new Set([...told.fresh].filter((id) => !before.has(id)))
    if (arrived.size) announce(arrived)
  }, [token, told])

  const sound = useOrderSound()
  const forgotten = useAnyOlderThan(waiting.filter((o) => !silenced.has(o.id)), RING_AFTER)
  const ringing = forgotten && sound === 'on'
  useEffect(() => {
    if (!ringing) return
    let timer: ReturnType<typeof setTimeout>
    // Counted from the last chime, because a tab change starts this again.
    const wait = () => { timer = setTimeout(ring, Math.max(0, RING_EVERY_MS - sinceChime())) }
    const ring = () => { playChime(); wait() }
    wait()
    return () => clearTimeout(timer)
  }, [ringing])

  const settle = useCallback((id: string) => setTold((prev) => ({ ...prev, fresh: new Set([...prev.fresh].filter((x) => x !== id)) })), [])
  const stopRinging = () => setTold({ ...told, silenced: new Set(waiting.map((o) => o.id)) })
  return { fresh, settle, ringing, stopRinging }
}

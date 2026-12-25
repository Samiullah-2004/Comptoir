import { useEffect, useEffectEvent, useRef, useSyncExternalStore } from 'react'
import { socket } from '../lib/socket'

/** Connects on first use and calls the handler for each event. */
export function useSocketEvent<T = unknown>(event: string, handler: (payload: T) => void, enabled = true) {
  const onEvent = useEffectEvent(handler)
  useEffect(() => {
    if (!enabled) return
    const listener = (payload: T) => onEvent(payload)
    socket.on(event, listener)
    if (!socket.active) socket.connect()
    return () => { socket.off(event, listener) }
  }, [event, enabled])
}

/** Runs when the connection comes back, not when it is first made: nothing was missed before that. */
export function useReconnect(handler: () => void) {
  const connectedBefore = useRef(socket.connected)
  useSocketEvent('connect', () => {
    if (connectedBefore.current) handler()
    connectedBefore.current = true
  })
}

function subscribe(onChange: () => void) {
  socket.on('connect', onChange)
  socket.on('disconnect', onChange)
  return () => {
    socket.off('connect', onChange)
    socket.off('disconnect', onChange)
  }
}

export function useSocketConnected() {
  return useSyncExternalStore(subscribe, () => socket.connected)
}

/** Follow orders by tracking token. Rooms are per connection, so rejoin after every reconnect. */
export function useTrackRooms(tokens: string[]) {
  const key = tokens.join(',')
  useEffect(() => {
    if (!key) return
    const join = () => key.split(',').forEach((t) => socket.emit('trackOrder', t))
    socket.on('connect', join)
    if (socket.connected) join()
    else if (!socket.active) socket.connect()
    return () => { socket.off('connect', join) }
  }, [key])
}

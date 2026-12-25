import { io } from 'socket.io-client'

/**
 * One shared connection. The server puts verified admins in their own room and
 * customers only hear about orders whose private tracking token they hold.
 */
export const socket = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000', {
  autoConnect: false,
  auth: (send) => {
    let token: string | null = null
    try { token = localStorage.getItem('token') } catch { /* storage blocked */ }
    send(token ? { token } : {})
  },
})

/** Signing in or out changes which rooms we belong to, so reconnect. */
export function refreshSocketIdentity() {
  if (socket.active) socket.disconnect().connect()
}

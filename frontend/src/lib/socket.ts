import { io } from 'socket.io-client'

const { VITE_SOCKET_URL, VITE_GRAPHQL_URL } = import.meta.env
/** Live updates come from the same server as the API, unless told otherwise. */
const server = VITE_SOCKET_URL || new URL(VITE_GRAPHQL_URL || 'http://localhost:4000', window.location.href).origin

/**
 * One shared connection. The server puts verified admins in their own room and
 * customers only hear about orders whose private tracking token they hold.
 */
export const socket = io(server, {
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

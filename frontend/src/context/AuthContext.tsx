import { createContext, useContext, useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { forgetAccountOrders } from '../components/account/recentOrders'
import { client, onTokenRejected } from '../lib/apolloClient'
import { refreshSocketIdentity } from '../lib/socket'
import { CART_KEY, FORM_KEY, PENDING_KEY } from '../lib/storageKeys'
import { useToast } from './ToastContext'

interface User {
  id: string
  name: string
  email: string
  role: string
}

interface Session { token: string | null; user: User | null }

interface AuthContextType extends Session {
  login: (token: string, user: User) => void
  logout: () => void
}

const NOBODY: Session = { token: null, user: null }
/** The longest wait a browser timer can count. */
const MAX_TIMER = 2 ** 31 - 1

const AuthContext = createContext<AuthContextType | null>(null)

/** When a login stops working, in milliseconds. 0 when it cannot be read. */
function expiryOf(token: string) {
  try {
    const { exp } = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return typeof exp === 'number' ? exp * 1000 : Infinity
  } catch {
    return 0
  }
}

function dropSession() {
  try {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
  } catch { /* storage blocked */ }
}

function loadSession(): Session {
  try {
    const token = localStorage.getItem('token')
    const stored = localStorage.getItem('user')
    if (token && stored && expiryOf(token) > Date.now()) return { token, user: JSON.parse(stored) }
  } catch { /* damaged or blocked: start logged out */ }
  dropSession()
  return NOBODY
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(loadSession)
  const { toast } = useToast()

  function change(next: Session) {
    setSession(next)
    // Drop cached orders etc. so the next account doesn't see them.
    void client.clearStore()
    refreshSocketIdentity()
  }

  function login(token: string, user: User) {
    try {
      // The user first: other tabs react to the token and look for both.
      localStorage.setItem('user', JSON.stringify(user))
      localStorage.setItem('token', token)
    } catch { /* storage blocked: logged in until the page is closed */ }
    setSession({ token, user })
    refreshSocketIdentity()
  }

  function logout() {
    dropSession()
    change(NOBODY)
    // Someone else may use this device next: leave no name, address, cart or orders behind.
    forgetAccountOrders()
    for (const key of [FORM_KEY, PENDING_KEY, CART_KEY]) {
      try { localStorage.removeItem(key) } catch { /* storage blocked */ }
    }
    // Browsers only tell the other tabs. This one needs to hear it too.
    window.dispatchEvent(new StorageEvent('storage', { key: CART_KEY }))
  }

  /** The login ran out by itself. It is still the same person, so their cart and details stay. */
  const expire = useEffectEvent((token: string) => {
    if (token !== session.token) return
    dropSession()
    change(NOBODY)
    toast('Your login has expired. Please log in again.', { tone: 'info', duration: 8000 })
  })

  useEffect(() => onTokenRejected((token) => expire(token)), [])

  // A kitchen tablet can stay open for days, so do not wait for a request to fail.
  useEffect(() => {
    const { token } = session
    if (!token) return
    let timer: ReturnType<typeof setTimeout>
    const check = () => {
      clearTimeout(timer)
      const left = expiryOf(token) - Date.now()
      if (left <= 0) expire(token)
      else timer = setTimeout(check, Math.min(left, MAX_TIMER))
    }
    check()
    // Timers stand still while a device sleeps.
    window.addEventListener('focus', check)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', check)
    }
  }, [session])

  // Logging in or out in one tab counts for all of them.
  const follow = useEffectEvent((e: StorageEvent) => {
    if (e.key !== 'token' && e.key !== null) return
    const next = loadSession()
    if (next.token !== session.token) change(next)
  })
  useEffect(() => {
    const onStorage = (e: StorageEvent) => follow(e)
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  return (
    <AuthContext.Provider value={{ ...session, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

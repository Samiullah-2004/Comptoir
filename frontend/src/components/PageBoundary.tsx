import { Component, type ReactNode } from 'react'
import { ErrorState } from './StatusViews'

const KEY = 'reloaded-at'
const MISSING_FILE = /dynamically imported module|importing a module script|error loading/i

/** True at most once a minute, so a file that is really gone cannot cause an endless loop. */
function mayReload() {
  try {
    const last = Number(sessionStorage.getItem(KEY))
    sessionStorage.setItem(KEY, String(Date.now()))
    return Date.now() - last > 60_000
  } catch {
    return false
  }
}

/**
 * Pages load when they are first opened. After an update their old files are gone, and a
 * weak connection can lose them too. Without this the whole site would turn blank.
 */
export default class PageBoundary extends Component<{ page: string; children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error) {
    if (MISSING_FILE.test(error.message) && navigator.onLine && mayReload()) window.location.reload()
  }

  componentDidUpdate(prev: { page: string }) {
    if (this.state.error && prev.page !== this.props.page) this.setState({ error: null })
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="flex min-h-svh flex-col items-center justify-center bg-bg pb-24">
        <ErrorState page title="This page didn’t load" error={new Error('Check your connection, then load it again. Your order is still saved.')} onRetry={() => window.location.reload()} />
        {/* A plain link: a fresh start is what helps here. */}
        <a href="/" className="-mt-10 inline-flex min-h-11 items-center font-bold text-accent-fg underline underline-offset-4">Go to the menu</a>
      </main>
    )
  }
}

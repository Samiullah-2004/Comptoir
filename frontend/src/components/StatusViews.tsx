import { useEffect, useState, type ReactNode } from 'react'
import Wobble from './motion/Wobble'
import { friendlyError, isServiceUnavailable } from '../lib/errors'

export function MenuSkeleton({ cards = 8 }: { cards?: number }) {
  return (
    <div role="status" aria-label="Loading the menu">
      <div className="skeleton mb-7 h-12 w-56 rounded-full" />
      <div className="grid grid-cols-2 gap-x-3.5 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i}>
            <div className="skeleton aspect-square w-full rounded-full" />
            <div className="skeleton mt-4 h-5 w-3/4 rounded-full" />
            <div className="skeleton mt-2.5 h-5 w-1/3 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function ListSkeleton({ rows = 3, className = 'h-32' }: { rows?: number; className?: string }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className={`skeleton rounded-[24px] ${className}`} />)}
    </div>
  )
}

/** Appears only if loading drags on: a sleeping server can take a minute to wake. */
export function SlowLoadingHint({ afterMs = 4000 }: { afterMs?: number }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setShow(true), afterMs)
    return () => clearTimeout(t)
  }, [afterMs])
  if (!show) return null
  return <p role="status" className="mb-5 font-semibold text-text-secondary">Opening the kitchen. The first visit of the day can take up to a minute.</p>
}

interface ErrorStateProps {
  error: unknown
  onRetry?: () => unknown
  title?: string
  /** It is all there is on the page, so its title is the page's heading. */
  page?: boolean
}

export function ErrorState({ error, onRetry, title, page }: ErrorStateProps) {
  const offline = isServiceUnavailable(error)
  const [trying, setTrying] = useState(false)
  const Heading = page ? 'h1' : 'h2'

  // A sleeping server can take a while, so show that the tap counted.
  async function retry() {
    setTrying(true)
    try { await onRetry?.() } catch { /* still failing: the message above stays */ }
    setTrying(false)
  }

  return (
    <div role="alert" className="mx-auto max-w-md px-4 py-16 text-center">
      <Wobble className="mx-auto mb-6 w-24" />
      <Heading className="mb-2 text-2xl font-bold">{title ?? (offline ? 'We can’t reach the kitchen' : 'That didn’t load')}</Heading>
      <p className="mb-6 text-text-secondary">{offline ? 'Check your connection, or try again in a minute. Your order is still saved.' : friendlyError(error)}</p>
      {onRetry && <button type="button" onClick={retry} disabled={trying} className="btn btn-primary">{trying ? 'Trying again' : 'Try again'}</button>}
    </div>
  )
}

export function EmptyState({ title, description, action, page }: { title: string; description?: string; action?: ReactNode; page?: boolean }) {
  const Heading = page ? 'h1' : 'h2'
  return (
    <div className="mx-auto max-w-sm px-4 py-16 text-center">
      <Wobble className="mx-auto mb-6 w-28" />
      <Heading className="mb-2 text-2xl font-bold">{title}</Heading>
      {description && <p className="mb-6 text-text-secondary">{description}</p>}
      {action}
    </div>
  )
}

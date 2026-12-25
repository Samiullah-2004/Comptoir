import { useLocation, useSearchParams } from 'react-router-dom'

interface AuthState {
  from?: string
  /** Typed on the other form already, so nobody types it twice. */
  email?: string
}

/** Only a path on this site: "//evil.com" and "/\evil.com" leave it in some browsers. */
function internalPath(path: unknown) {
  if (typeof path !== 'string' || !/^\/(?![/\\])/.test(path)) return null
  // Control characters are dropped by URL parsers, which can turn "/\t/x" into "//x".
  if ([...path].some((c) => c.charCodeAt(0) < 32)) return null
  return /^\/(login|register)\b/.test(path) ? null : path
}

/** Where to go after logging in, and how to carry that between the login and register pages. */
export function useAuthDestination() {
  const [params] = useSearchParams()
  const state = useLocation().state as AuthState | null
  const next = internalPath(params.get('next')) ?? internalPath(state?.from)
  return {
    next,
    email: typeof state?.email === 'string' ? state.email : '',
    query: next ? `?next=${encodeURIComponent(next)}` : '',
    destinationFor: (role: string) => next ?? (role === 'ADMIN' ? '/admin' : '/'),
  }
}

import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client'
import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { SetContextLink } from '@apollo/client/link/context'
import { ErrorLink } from '@apollo/client/link/error'
import { RetryLink } from '@apollo/client/link/retry'

const httpLink = new HttpLink({
  uri: import.meta.env.VITE_GRAPHQL_URL || 'http://localhost:4000/graphql',
})

const authLink = new SetContextLink((prevContext) => {
  const token = localStorage.getItem('token')
  return {
    headers: {
      ...prevContext.headers,
      authorization: token ? `Bearer ${token}` : '',
    },
  }
})

let onRejected: (token: string) => void = () => {}

/** Tells the app that the server no longer accepts this login. */
export function onTokenRejected(handler: (token: string) => void) {
  onRejected = handler
}

const sessionLink = new ErrorLink(({ error, operation }) => {
  // A wrong password uses the same code, and says nothing about an existing login.
  if (operation.operationName === 'Login' || !CombinedGraphQLErrors.is(error)) return
  if (!error.errors.some((e) => e.extensions?.code === 'UNAUTHENTICATED')) return
  const sent: string = operation.getContext().headers?.authorization ?? ''
  if (sent) onRejected(sent.replace('Bearer ', ''))
})

// The API runs on Render's free tier, which sleeps when idle and can take up
// to a minute to wake. Retrying network failures with backoff lets the first
// visitor ride out the cold start instead of seeing an error.
const retryLink = new RetryLink({
  delay: { initial: 800, max: 8000, jitter: true },
  attempts: {
    max: 6,
    retryIf: (error, operation) => {
      // Never replay a mutation: it may have gone through already.
      const isQuery = operation.query.definitions.some(
        (d) => d.kind === 'OperationDefinition' && d.operation === 'query',
      )
      return isQuery && !!error
    },
  },
})

export const client = new ApolloClient({
  link: ApolloLink.from([retryLink, sessionLink, authLink, httpLink]),
  cache: new InMemoryCache({
    // Undoing a step shortens the history, so take the server's list as it is.
    typePolicies: { Order: { fields: { statusHistory: { merge: false }, items: { merge: false } } } },
  }),
})

import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { friendlyError, isServiceUnavailable } from '../../lib/errors'

/** friendlyError talks to customers about "the kitchen". Staff are the kitchen. */
export function staffError(error: unknown) {
  return isServiceUnavailable(error)
    ? 'That didn’t go through. Check the internet connection on this device and try again.'
    : friendlyError(error)
}

/** The server understood and said no, so trying again changes nothing. */
export const isRefusal = (error: unknown) => CombinedGraphQLErrors.is(error) && error.errors.some((e) => e.extensions?.code === 'BAD_USER_INPUT')

export interface Problem { message: string; refused: boolean }
export const problemFrom = (error: unknown): Problem => ({ message: staffError(error), refused: isRefusal(error) })

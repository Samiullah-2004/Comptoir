import { useQuery } from '@apollo/client/react'
import { useReconnect, useSocketEvent } from './useSocket'
import { GET_STORE_SETTINGS } from '../graphql/queries'
import { DELIVERY_FEE, TAX_RATE } from '../lib/pricing'
import type { StoreSettings } from '../types'

const FALLBACK: StoreSettings = {
  acceptingOrders: true, closedMessage: null, etaMinMinutes: 30, etaMaxMinutes: 45,
  deliveryFee: DELIVERY_FEE, taxRate: TAX_RATE, cardPaymentsEnabled: true,
}

export function useStoreSettings() {
  const { data, refetch } = useQuery<{ storeSettings: StoreSettings }>(GET_STORE_SETTINGS)
  // The kitchen can pause orders or change the wait at any moment. The server uses one event for both.
  const refresh = () => { refetch().catch(() => {}) }
  useSocketEvent('menuUpdated', refresh)
  useReconnect(refresh)
  return data?.storeSettings ?? FALLBACK
}

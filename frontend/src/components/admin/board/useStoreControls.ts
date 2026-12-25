import { useState } from 'react'
import { useMutation, useQuery } from '@apollo/client/react'
import { useToast } from '../../../context/ToastContext'
import { UPDATE_STORE_SETTINGS } from '../../../graphql/mutations'
import { GET_STORE_SETTINGS } from '../../../graphql/queries'
import { useSocketEvent } from '../../../hooks/useSocket'
import { useStoreSettings } from '../../../hooks/useStoreSettings'
import type { StoreSettings } from '../../../types'
import { staffError } from '../staffError'

type Changes = Partial<Pick<StoreSettings, 'acceptingOrders' | 'closedMessage' | 'etaMinMinutes' | 'etaMaxMinutes'>>

export function useStoreControls() {
  const settings = useStoreSettings()
  const { refetch } = useQuery<{ storeSettings: StoreSettings }>(GET_STORE_SETTINGS)
  const [mutate] = useMutation<{ updateStoreSettings: StoreSettings }, Changes>(UPDATE_STORE_SETTINGS)
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)

  // The server announces settings changes, made on any device, as a menu update.
  useSocketEvent('menuUpdated', () => { refetch().catch(() => {}) })

  async function save(changes: Changes, message: string) {
    setSaving(true)
    try {
      await mutate({
        variables: changes,
        update(cache, { data }) {
          if (data) cache.writeQuery({ query: GET_STORE_SETTINGS, data: { storeSettings: data.updateStoreSettings } })
        },
      })
      toast(message)
      return true
    } catch (err) {
      toast(staffError(err), { tone: 'error' })
      return false
    } finally {
      setSaving(false)
    }
  }

  return { settings, saving, save }
}

export type StoreControls = ReturnType<typeof useStoreControls>

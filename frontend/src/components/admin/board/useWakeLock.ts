import { useEffect } from 'react'

/** Keeps the tablet awake while the board is on screen. Browsers without it just carry on. */
export function useWakeLock() {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let done = false
    async function hold() {
      if (document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (done) await lock.release()
      } catch {
        // Refused, for example on low battery.
      }
    }
    void hold()
    // The browser drops the lock whenever the tab is hidden.
    document.addEventListener('visibilitychange', hold)
    return () => {
      done = true
      document.removeEventListener('visibilitychange', hold)
      void lock?.release().catch(() => {})
    }
  }, [])
}

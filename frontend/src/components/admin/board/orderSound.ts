import { useSyncExternalStore } from 'react'

/** `blocked`: staff want sound, but the browser stays silent until someone taps the page. */
export type SoundState = 'off' | 'on' | 'blocked'

const KEY = 'order-sound'
const listeners = new Set<() => void>()
let wanted = readPreference()
let audio: AudioContext | null = null
let lastPlayed = -Infinity

function readPreference() {
  try { return localStorage.getItem(KEY) === 'on' } catch { return false }
}

const emit = () => listeners.forEach((l) => l())

function getState(): SoundState {
  if (!wanted) return 'off'
  return audio?.state === 'running' ? 'on' : 'blocked'
}

/** Must run inside a tap, or after one, for the browser to allow it. */
async function unlock() {
  if (!audio) {
    audio = new AudioContext()
    audio.addEventListener('statechange', emit)
  }
  if (audio.state !== 'running') await audio.resume()
}

function onClick() {
  if (wanted && audio?.state !== 'running') void unlock()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) window.addEventListener('click', onClick)
  if (navigator.userActivation?.hasBeenActive) onClick()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('click', onClick)
  }
}

export function useOrderSound() {
  return useSyncExternalStore(subscribe, getState)
}

export const sinceChime = () => performance.now() - lastPlayed

/** Three rising bell notes. Drawn in code, so there is no file to download. */
export function playChime() {
  if (getState() !== 'on' || !audio || sinceChime() < 1500) return
  lastPlayed = performance.now()
  const start = audio.currentTime + 0.02
  const volume = audio.createGain()
  volume.gain.value = 0.5
  volume.connect(audio.destination)
  for (const [i, pitch] of [659.25, 830.61, 987.77].entries()) {
    // A quiet overtone on each note makes it carry over a kitchen fan.
    for (const [ratio, level, length] of [[1, 0.6, 1.1], [2.76, 0.12, 0.35]] as const) {
      const at = start + i * 0.16
      const tone = audio.createOscillator()
      const envelope = audio.createGain()
      tone.frequency.value = pitch * ratio
      envelope.gain.setValueAtTime(0, at)
      envelope.gain.linearRampToValueAtTime(level, at + 0.008)
      envelope.gain.exponentialRampToValueAtTime(0.0001, at + length)
      tone.connect(envelope).connect(volume)
      tone.start(at)
      tone.stop(at + length)
    }
  }
}

/** Off turns on, on turns off, and blocked only needs this very tap. */
export async function toggleOrderSound() {
  wanted = getState() !== 'on'
  try { localStorage.setItem(KEY, wanted ? 'on' : 'off') } catch { /* storage blocked: lasts for this visit */ }
  emit()
  if (!wanted) return
  await unlock()
  playChime()
}

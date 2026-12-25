import { useEffect, useEffectEvent, useState } from 'react'
import { motion } from 'framer-motion'
import { SPRING, useReducedMotion } from '../../lib/motion'
import { XIcon } from '../icons'
import { BUBBLE } from './perch'

const STAY_MS = 8000
/** Scrolling this far means the page is more interesting than he is. */
const FAR = 160

/** One hello per visit. It leaves by itself, unless someone is reading or about to press it. */
export default function SpeechBubble({ at, onOpen, onDone }: { at: { left: number; top: number }; onOpen: () => void; onDone: () => void }) {
  const [held, setHeld] = useState(false)
  const reduced = useReducedMotion()
  const done = useEffectEvent(onDone)
  useEffect(() => {
    if (held) return
    const t = setTimeout(done, STAY_MS)
    return () => clearTimeout(t)
  }, [held])
  useEffect(() => {
    const from = window.scrollY
    const onScroll = () => { if (Math.abs(window.scrollY - from) > FAR) done() }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  // Scrolled away after it was read: that was the hello for this visit.
  useEffect(() => {
    let read = false
    const t = setTimeout(() => { read = true }, 1800)
    return () => {
      clearTimeout(t)
      if (read) done()
    }
  }, [])

  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.14 } }}
      transition={{ ...SPRING, delay: reduced ? 0 : 0.5 }}
      onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
      className="pointer-events-auto absolute flex origin-bottom-right items-center rounded-[22px] rounded-br-[6px] bg-cream font-semibold text-[#2A0812] shadow-[0_10px_28px_-8px_rgba(0,0,0,0.6)]"
      style={{ ...at, ...BUBBLE }}
    >
      <button type="button" onClick={onOpen} className="h-full min-w-0 flex-1 rounded-l-[22px] pl-4 text-left text-[15px]">Hungry? Ask me anything</button>
      <button type="button" onClick={onDone} aria-label="Dismiss" className="flex h-full w-11 shrink-0 items-center justify-center rounded-full"><XIcon className="h-4 w-4" /></button>
    </motion.div>
  )
}

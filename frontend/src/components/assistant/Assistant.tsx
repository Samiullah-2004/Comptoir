import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { brand } from '../../config/brand'
import { useCart } from '../../context/CartContext'
import { useStoreSettings } from '../../hooks/useStoreSettings'
import { SPRING_SOFT, useReducedMotion } from '../../lib/motion'
import { lockScroll, useTopSheet } from '../../lib/openSheets'
import { COUNTER, FEET, VIEW } from './chef/framing'
import ChatPanel from './ChatPanel'
import ChefFigure, { type ChefHandle } from './ChefFigure'
import { usePerch } from './perch'
import SpeechBubble from './SpeechBubble'
import { useConversation } from './useConversation'
import { useViewport } from './useViewport'

const GREETED = 'chef-greeted'
/** Below this there is no room for both him and the conversation. */
const SHORT = 470

function greetedBefore() {
  try {
    return sessionStorage.getItem(GREETED) !== null
  } catch {
    return false
  }
}

export default function Assistant({ hidden, raised }: { hidden: boolean; raised: boolean }) {
  const settings = useStoreSettings()
  const { count } = useCart()
  const topSheet = useTopSheet()
  const reduced = useReducedMotion()
  const { width, height, covered } = useViewport()
  const [open, setOpen] = useState(false)
  /** Open, or still on the way out: until then he passes in front of the header. */
  const [onTop, setOnTop] = useState(false)
  const [arrived, setArrived] = useState(false)
  const [focused, setFocused] = useState(false)
  const [greeted, setGreeted] = useState(greetedBefore)
  const [seat, setSeat] = useState({ x: 0, y: 0 })
  const spot = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const chef = useRef<ChefHandle>(null)

  const phone = width < 768
  const sheet = width < 640
  const unit = width < 350 ? 33 : phone ? 38 : 48
  const ducking = open && height < SHORT
  const away = hidden || (topSheet !== null && !open)
  if (hidden && open) setOpen(false)

  const { messages, started, waiting, ask } = useConversation(settings, () => chef.current?.play('talk'))
  const perch = usePerch(spot, { enabled: !open && !away, shy: phone, watch: `${raised} ${width} ${count > 0}` })

  // Up on the counter, wherever the panel ends up being.
  useLayoutEffect(() => {
    if (!open || !panel.current || !spot.current) return
    const place = () => {
      const [p, s] = [panel.current, spot.current]
      if (!p || !s) return
      const edge = p.offsetTop + (COUNTER - FEET) * VIEW.height * unit
      const middle = p.offsetLeft + p.offsetWidth - (sheet ? 104 : 122)
      setSeat({ x: middle - (s.offsetLeft + s.offsetWidth / 2), y: edge - (s.offsetTop + s.offsetHeight) })
    }
    place()
    const watch = new ResizeObserver(place)
    watch.observe(panel.current)
    return () => watch.disconnect()
  }, [open, unit, sheet, width, height, covered])

  // On phones the chat takes the screen, so the page behind it holds still and stays out of reach.
  const modal = open && sheet
  useEffect(() => {
    if (!modal) return
    return lockScroll()
  }, [modal])
  useEffect(() => {
    const page = document.getElementById('root')
    if (!modal || topSheet || !page) return
    page.inert = true
    return () => { page.inert = false }
  }, [modal, topSheet])

  // Something went into the order, from here or from the menu: he is delighted.
  const known = useRef(count)
  useEffect(() => {
    if (count > known.current) chef.current?.play('cheer')
    known.current = count
  }, [count])

  const close = useCallback(() => {
    setOpen(false)
    requestAnimationFrame(() => button.current?.focus({ preventScroll: true }))
  }, [])

  function endGreeting() {
    setGreeted(true)
    try {
      sessionStorage.setItem(GREETED, '1')
    } catch { /* storage blocked: he may say hello once more */ }
  }

  function toggle() {
    if (open) {
      close()
      return
    }
    endGreeting()
    setOnTop(true)
    setOpen(true)
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !open || topSheet) return
    e.stopPropagation()
    close()
  }

  const wave = useEffectEvent(() => { if (!open) chef.current?.play('wave') })
  useEffect(() => {
    if (!arrived) return
    const t = setTimeout(wave, 350)
    return () => clearTimeout(t)
  }, [arrived])

  const figure = { width: Math.round(unit * 2.18), height: Math.round(unit * 3.4) }
  // Tucked away while the page scrolls down: only his hat looks over the edge.
  const resting = focused ? { x: 0, y: 0 } : perch.moving ? { x: perch.x, y: Math.max(perch.y, figure.height * 0.62) } : perch
  const at = open ? seat : away ? { x: 0, y: figure.height + 60 } : { x: resting.x, y: resting.y }
  const bubble = !greeted && arrived && !open && !away && !perch.moving && !focused ? perch.bubble : null

  return createPortal(
    <div
      data-assistant onKeyDown={onKeyDown}
      className={`pointer-events-none fixed inset-x-0 top-0 overflow-clip ${onTop ? 'bottom-0 z-50' : raised && phone ? 'bottom-[calc(2.6rem+env(safe-area-inset-bottom))] z-[29]' : 'bottom-0 z-[29]'}`}
    >
      <AnimatePresence onExitComplete={() => { if (!open) setOnTop(false) }}>
        {modal && (
          <motion.div
            key="veil" onClick={close} className="pointer-events-auto absolute inset-0 bg-black/60"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
          />
        )}
        {open && (
          <ChatPanel
            key="panel" ref={panel} sheet={sheet} short={ducking} room={height} covered={covered} chefRoom={Math.round(unit * 2.62)}
            settings={settings} messages={messages} started={started} waiting={waiting} onAsk={ask} onClose={close}
            onTyping={() => chef.current?.look(-0.55, 0.95)}
          />
        )}
      </AnimatePresence>

      <motion.div
        ref={spot} initial={{ x: 0, y: figure.height + 60 }} animate={{ ...at, opacity: ducking && reduced ? 0 : 1 }}
        transition={reduced ? { duration: 0 } : SPRING_SOFT}
        className={`absolute right-1.5 md:right-5 ${open ? 'bottom-2' : raised && phone ? 'bottom-[1.95rem]' : 'bottom-[calc(0.6rem+env(safe-area-inset-bottom))]'}`}
        style={figure}
      >
        <ChefFigure
          ref={chef} place={open ? 'counter' : 'corner'} unit={unit} active={!away} thinking={waiting} ducking={ducking}
          onReady={() => setArrived(true)}
        />
        <button
          ref={button} type="button" onClick={toggle} inert={away || ducking}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') chef.current?.play('hop') }}
          onFocus={(e) => setFocused(e.currentTarget.matches(':focus-visible'))} onBlur={() => setFocused(false)}
          aria-label={open ? `Close the chat with ${brand.assistant.name}` : `Ask ${brand.assistant.name} about the menu or your order`}
          aria-expanded={open} aria-controls={open ? 'chef-chat' : undefined}
          className={`absolute inset-0 touch-manipulation rounded-[28px] ${away || ducking ? '' : 'pointer-events-auto'} ${open ? 'bottom-[24%]' : ''}`}
        />
      </motion.div>

      <AnimatePresence>
        {bubble && <SpeechBubble key="hello" at={bubble} onOpen={toggle} onDone={endGreeting} />}
      </AnimatePresence>
    </div>,
    document.body,
  )
}

import { useEffect, useRef, useState, type FormEvent, type Ref } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { brand } from '../../config/brand'
import { useCart } from '../../context/CartContext'
import { glideInside } from '../../lib/glide'
import { SPRING, useReducedMotion } from '../../lib/motion'
import { formatPKR } from '../../lib/pricing'
import type { StoreSettings } from '../../types'
import { XIcon } from '../icons'
import NumberTicker from '../motion/NumberTicker'
import { QUICK_QUESTIONS } from './brain'
import ChatMessage, { Tossing } from './ChatMessage'
import { SendIcon } from './icons'
import type { Message } from './useConversation'

interface Props {
  ref?: Ref<HTMLDivElement>
  /** Phones: a sheet from the bottom edge. */
  sheet: boolean
  /** Hardly any height left, as with a keyboard on a phone held sideways. */
  short: boolean
  /** Height you can see, and how much of the bottom a keyboard covers. */
  room: number
  covered: number
  /** What he needs above the panel. */
  chefRoom: number
  settings: StoreSettings
  messages: Message[]
  started: boolean
  waiting: boolean
  onAsk: (question: string) => void
  onClose: () => void
  onTyping: () => void
}

export default function ChatPanel({ ref, sheet, short, room, covered, chefRoom, settings, messages, started, waiting, onAsk, onClose, onTyping }: Props) {
  const [draft, setDraft] = useState('')
  const reduced = useReducedMotion()
  const { count, total } = useCart()
  const input = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const log = useRef<HTMLDivElement>(null)

  // With a mouse you want to type at once. On a phone that would throw the keyboard over everything.
  useEffect(() => {
    const target = window.matchMedia('(hover: hover) and (pointer: fine)').matches ? input.current : heading.current
    target?.focus({ preventScroll: true })
  }, [])

  // Keep the last question on top, with its answer under it.
  const last = messages.at(-1)?.id
  useEffect(() => {
    const box = log.current
    if (!box) return
    const questions = box.querySelectorAll<HTMLElement>('[data-from=guest]')
    const question = questions[questions.length - 1]
    if (question) glideInside(box, { top: question.offsetTop - 14 })
  }, [last, waiting])

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!draft.trim() || waiting) return
    onAsk(draft)
    setDraft('')
  }

  const status = waiting ? 'Give me a second'
    : !settings.acceptingOrders ? 'Here, but the kitchen is not taking orders'
      : messages.at(-1)?.stuck ? 'Menu and order questions only right now' : 'Knows the menu and the prices'
  const quick = (
    <>{QUICK_QUESTIONS.map((q) => (
      <button key={q} type="button" onClick={() => onAsk(q)} disabled={waiting} className="h-11 shrink-0 whitespace-nowrap rounded-full border-[1.5px] border-border bg-surface px-4 text-[15px] font-semibold transition-colors hover:border-accent-fg active:scale-[0.97]">{q}</button>
    ))}</>
  )

  // On a low screen the quick questions scroll along with the conversation.
  const roomy = room >= 720
  const gap = sheet ? 0 : 20
  const height = short ? room - (sheet ? 0 : 16) : Math.min(sheet ? 700 : 600, room - chefRoom - gap - 6)
  const hidden = reduced ? { opacity: 0 } : sheet ? { y: '100%' } : { opacity: 0, scale: 0.35, y: 40 }

  return (
    <motion.div
      ref={ref} id="chef-chat" role="dialog" aria-modal={sheet || undefined} aria-labelledby="chef-chat-name"
      initial={hidden} animate={reduced ? { opacity: 1 } : sheet ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
      exit={{ ...hidden, transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } }} transition={reduced ? { duration: 0.15 } : SPRING}
      className={`pointer-events-auto absolute flex origin-[82%_100%] flex-col overflow-clip bg-bg text-text shadow-[0_0_0_1px_var(--color-border),0_24px_70px_-12px_rgba(0,0,0,0.75)] ${sheet ? 'inset-x-0 rounded-t-[24px]' : 'right-5 w-[400px] rounded-[24px]'}`}
      style={{ height, bottom: covered + (short && !sheet ? 8 : gap) }}
    >
      {/* The counter he leans on. */}
      <div className="h-2.5 shrink-0 bg-mustard" />
      <motion.header
        onPanEnd={(_, { offset, velocity }) => { if (sheet && (offset.y > 70 || velocity.y > 500)) onClose() }}
        className={`flex shrink-0 items-center gap-3 bg-stage pl-5 pr-2.5 text-cream ${short ? 'py-1' : 'pb-3 pt-4'} ${sheet ? 'touch-none' : ''}`}
      >
        <div className="min-w-0 flex-1">
          <h2 ref={heading} id="chef-chat-name" tabIndex={-1} className="font-display text-[1.7rem] outline-none!">{brand.assistant.name}</h2>
          {!short && <p className="mt-1.5 text-[15px] leading-tight text-cream/85">{status}</p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Close the chat" className="icon-btn self-start hover:bg-white/10!"><XIcon /></button>
      </motion.header>

      <div ref={log} role="log" aria-label={`Conversation with ${brand.assistant.name}`} tabIndex={0} className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-4 -outline-offset-4">
        {messages.map((m) => <ChatMessage key={m.id} message={m} />)}
        {!started && <div className="flex flex-wrap gap-2 pt-1">{quick}</div>}
        {waiting && <Tossing />}
        {started && !waiting && !roomy && <div className="no-scrollbar -mx-4 flex shrink-0 gap-2 overflow-x-auto px-4">{quick}</div>}
        {/* Room to bring the last question to the top. */}
        {started && <div aria-hidden className="min-h-[18%] flex-1 shrink-0" />}
      </div>

      <div className="shrink-0 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
        {started && roomy && <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pt-3 *:h-11 *:bg-bg">{quick}</div>}
        {count > 0 && !short && (
          <Link to="/checkout" className="mx-4 mt-3 flex h-12 items-center justify-between gap-3 rounded-full bg-accent px-5 font-bold text-on-accent transition-colors hover:bg-accent-hover">
            <span>Checkout, {count} {count === 1 ? 'item' : 'items'}</span>
            <NumberTicker value={total} format={formatPKR} />
          </Link>
        )}
        <form onSubmit={submit} className="flex items-center gap-2 p-3">
          <input
            ref={input} value={draft} maxLength={500} enterKeyHint="send" autoComplete="off" aria-label="Your question" placeholder="Try spicy pizza under 1500"
            onChange={(e) => { setDraft(e.target.value); onTyping() }} onFocus={onTyping}
            className="input-field min-w-0 flex-1 rounded-full! px-5!"
          />
          <button type="submit" aria-label="Send" disabled={!draft.trim() || waiting} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent transition-[background-color,transform,opacity] hover:bg-accent-hover active:scale-90 disabled:opacity-45">
            <SendIcon />
          </button>
        </form>
      </div>
    </motion.div>
  )
}

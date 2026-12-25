import { useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { brand } from '../../config/brand'
import { GET_CATEGORIES } from '../../graphql/queries'
import { SPRING, useReducedMotion } from '../../lib/motion'
import type { Category } from '../../types'
import { PhoneIcon, PinIcon, ScooterIcon, StoreIcon } from '../icons'
import './assistant.css'
import type { ChatLink } from './brain'
import ChatDish from './ChatDish'
import { PizzaIcon } from './icons'
import type { Message } from './useConversation'

const FIRST = 4
const ICONS = { track: ScooterIcon, phone: PhoneIcon, map: PinIcon, menu: StoreIcon }

function AnswerLink({ link }: { link: ChatLink }) {
  const Icon = ICONS[link.icon]
  const style = 'inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] border-accent-fg px-4 text-[15px] font-bold text-accent-fg transition-colors hover:bg-raised'
  if ('to' in link) return <Link to={link.to} className={style}><Icon />{link.label}</Link>
  const outside = link.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {}
  return <a href={link.href} {...outside} className={style}><Icon />{link.label}</a>
}

/** A page of the menu, written out for this question. */
function DishList({ ids, title }: { ids: string[]; title?: string }) {
  const { data } = useQuery<{ categories: Category[] }>(GET_CATEGORIES)
  const [all, setAll] = useState(false)
  const live = new Map(data?.categories.flatMap((c) => c.menuItems.map((d) => [d.id, d] as const)))
  const dishes = ids.flatMap((id) => live.get(id) ?? [])
  if (dishes.length === 0) return null
  const shown = all ? dishes : dishes.slice(0, dishes.length === FIRST + 1 ? FIRST + 1 : FIRST)
  return (
    <section aria-label={title ?? 'Dishes'} className="rounded-[20px] border border-border bg-surface px-3.5 pb-1.5 pt-3.5">
      {title && <h3 className="mb-1 font-display text-2xl leading-[1.1] text-accent-fg">{title}</h3>}
      <ul className="divide-y divide-border">
        {shown.map((dish) => <ChatDish key={dish.id} dish={dish} />)}
      </ul>
      {shown.length < dishes.length && (
        <button type="button" onClick={() => setAll(true)} className="mb-1 h-11 w-full rounded-full text-[15px] font-bold text-accent-fg hover:bg-raised">Show all {dishes.length}</button>
      )}
    </section>
  )
}

export default function ChatMessage({ message }: { message: Message }) {
  const reduced = useReducedMotion()
  const mine = message.from === 'guest'
  return (
    <motion.div
      data-from={message.from} initial={reduced ? false : { opacity: 0, y: 14, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={SPRING}
      className={mine ? 'max-w-[85%] origin-bottom-right self-end' : 'flex w-full origin-bottom-left flex-col gap-2'}
    >
      <p className={`w-fit max-w-full whitespace-pre-line rounded-[20px] px-4 py-2.5 leading-snug [overflow-wrap:anywhere] ${mine ? 'rounded-br-[6px] bg-accent font-semibold text-on-accent' : 'rounded-tl-[6px] bg-raised'}`}>
        <span className="sr-only">{mine ? 'You: ' : `${brand.assistant.name}: `}</span>{message.text}
      </p>
      {message.dishIds && <DishList ids={message.dishIds} title={message.title} />}
      {message.links && <div className="flex flex-wrap gap-2">{message.links.map((link) => <AnswerLink key={link.label} link={link} />)}</div>}
    </motion.div>
  )
}

/** He tosses his pizza above the counter, and a small one goes up here. */
export function Tossing() {
  return (
    <div className="flex w-fit flex-col items-center rounded-[20px] rounded-tl-[6px] bg-raised px-5 pb-2 pt-5">
      <PizzaIcon className="chef-toss h-7 w-7" />
      <span className="chef-toss-shadow mt-1 h-1 w-6 rounded-full bg-text" />
      <span className="sr-only">{brand.assistant.name} is thinking</span>
    </div>
  )
}

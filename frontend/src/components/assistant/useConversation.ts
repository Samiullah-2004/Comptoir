import { useEffect, useRef, useState } from 'react'
import { useApolloClient, useMutation } from '@apollo/client/react'
import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { brand } from '../../config/brand'
import { useAuth } from '../../context/AuthContext'
import { ASK_ASSISTANT } from '../../graphql/mutations'
import { GET_CATEGORIES } from '../../graphql/queries'
import type { Category, StoreSettings } from '../../types'
import { answerLocally, greeting, PHONE_LINK, type Answer, type Facts } from './brain'

export interface Message extends Answer {
  id: number
  from: 'chef' | 'guest'
  /** The question went further than he knows, and nobody answered. */
  stuck?: boolean
}

interface Saved { messages: Message[]; conversationId: string | null }

const KEY = 'chef-chat'
const EMPTY: Saved = { messages: [], conversationId: null }
const KEEP = 40

function load(): Saved {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Saved | null
    return Array.isArray(saved?.messages) ? saved : EMPTY
  } catch {
    return EMPTY
  }
}

/** A slip in here must not leave him thinking for ever: the question simply goes further. */
function tryLocally(question: string, facts: Facts) {
  try {
    return answerLocally(question, facts)
  } catch (error) {
    console.error(error)
    return null
  }
}

/** What was said during this visit. Answers from the menu first, and asks further only when that is not enough. */
export function useConversation(settings: StoreSettings, onAnswer: () => void) {
  const client = useApolloClient()
  const { user } = useAuth()
  const [{ messages, conversationId }, setSaved] = useState(load)
  const [waiting, setWaiting] = useState(false)
  const [askService] = useMutation<{ askAssistant: { answer: string; conversationId: string | null } }>(ASK_ASSISTANT)
  const latest = useRef(0)

  // Whoever logs out may be on a shared phone.
  const [owner, setOwner] = useState(user?.id)
  if (owner !== user?.id) {
    setOwner(user?.id)
    if (owner) setSaved(EMPTY)
  }

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ messages, conversationId }))
    } catch { /* storage blocked: the talk lasts until the page is closed */ }
  }, [messages, conversationId])

  const say = (message: Omit<Message, 'id'>, conversation?: string | null) => setSaved((now) => ({
    messages: [...now.messages, { ...message, id: (now.messages.at(-1)?.id ?? 0) + 1 }].slice(-KEEP),
    conversationId: conversation === undefined ? now.conversationId : conversation,
  }))

  /** What the service said, or an honest way out. */
  async function askFurther(question: string): Promise<[Omit<Message, 'id'>, string | null | undefined]> {
    try {
      const { data } = await askService({ variables: { question, conversationId } })
      if (!data) throw new Error('No answer')
      return [{ from: 'chef', text: data.askAssistant.answer }, data.askAssistant.conversationId]
    } catch (error) {
      const limited = CombinedGraphQLErrors.is(error) && error.errors.find((e) => e.extensions?.code === 'RATE_LIMITED')
      const text = limited ? limited.message
        : `That one is beyond me right now. The team can help on ${brand.phone.display}, or ask me about one of these.`
      return [{ from: 'chef', text, links: [PHONE_LINK], stuck: true }, undefined]
    }
  }

  async function ask(text: string) {
    const question = text.trim().slice(0, 500)
    if (!question || waiting) return
    const turn = ++latest.current
    say({ from: 'guest', text: question })
    setWaiting(true)
    // From the cache on every page that has shown the menu.
    const menu = await client.query<{ categories: Category[] }>({ query: GET_CATEGORIES }).then(({ data }) => data?.categories ?? [], () => [])
    const answer = tryLocally(question, { menu, settings })
    const [message, conversation] = answer ? [{ from: 'chef' as const, ...answer }, undefined] : await askFurther(question)
    if (turn !== latest.current) return
    say(message, conversation)
    setWaiting(false)
    onAnswer()
  }

  const opening: Message = { id: 0, from: 'chef', ...greeting({ settings }) }
  return { messages: [opening, ...messages], started: messages.length > 0, waiting, ask }
}

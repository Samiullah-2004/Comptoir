import { brand } from '../../config/brand'
import { formatPKR } from '../../lib/pricing'
import { searchMenu } from '../../lib/search'
import type { Category, MenuItem, StoreSettings } from '../../types'

export type ChatLink = { label: string; icon: 'track' | 'phone' | 'map' | 'menu' } & ({ to: string } | { href: string })

export interface Answer {
  text: string
  /** Heads the list of dishes. */
  title?: string
  /** Looked up in the live menu when shown, so prices never go stale. */
  dishIds?: string[]
  links?: ChatLink[]
}

export interface Facts {
  menu: Category[]
  settings: StoreSettings
}

export const PHONE_LINK: ChatLink = { label: `Call ${brand.phone.display}`, href: brand.phone.href, icon: 'phone' }
const TRACK_LINK: ChatLink = { label: 'Track your order', to: '/orders', icon: 'track' }
const MAP_LINK: ChatLink = { label: 'Open in maps', href: brand.mapUrl, icon: 'map' }
const MENU_LINK: ChatLink = { label: 'See the full menu', to: '/', icon: 'menu' }

export const QUICK_QUESTIONS = [
  'What do you recommend?', 'Something spicy', 'Under Rs. 800', 'Vegetarian dishes',
  'Something to drink', 'Delivery time and fee', 'Track my order', 'Opening hours',
]

export function greeting({ settings }: Pick<Facts, 'settings'>): Answer {
  const hello = `Salam, I am ${brand.assistant.name}. Tell me what you feel like eating, or ask about delivery, opening hours and your order.`
  return { text: settings.acceptingOrders ? hello : `${hello} ${closedLine(settings)}` }
}

const closedLine = (s: StoreSettings) => s.closedMessage || 'We are not taking orders right now.'
const waitLine = (s: StoreSettings) => `${s.etaMinMinutes} to ${s.etaMaxMinutes} minutes`
const list = (words: readonly string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`)

function clean(question: string) {
  return question.toLowerCase().normalize('NFKD').replace(/[\u2018\u2019'`]/g, '').replace(/(\d)[,\s](?=\d{3}\b)/g, '$1')
    .replace(/[^a-z0-9]+/g, ' ').trim()
}

interface Fact { when: RegExp; say: (facts: Facts, q: string) => Answer }

/** The first match wins, so the narrow questions stand before the broad ones. */
const FACTS: Fact[] = [
  {
    // Guessing here could hurt someone. Only the kitchen knows.
    when: /\b(allerg\w*|\w*nuts?|gluten|lactose|dairy|halal|haram|vegan|calories?|keto|c(o)?eliac|diabetic|ingredients?|msg|pork)\b/,
    say: () => ({ text: 'I would rather not guess about ingredients or allergies. Please ask the kitchen before you order.', links: [PHONE_LINK] }),
  },
  {
    when: /\b(refund|complain\w*|manager|wrong order|missing item|cold food|talk to|speak (to|with)|real person|human)\b/,
    say: () => ({ text: 'The team will sort that out with you on the phone.', links: [PHONE_LINK] }),
  },
  {
    when: /\b(cancel|change|edit)\b.*\border\b/,
    say: () => ({ text: 'Open your order to see what can still be done. If it is already being made, call us.', links: [TRACK_LINK, PHONE_LINK] }),
  },
  {
    when: /\b(track|tracking|wheres my|where is my|order status|status of|my order|mera order)\b/,
    say: () => ({ text: 'You can follow every step, from our kitchen to you, on the tracking page.', links: [TRACK_LINK] }),
  },
  {
    when: /\b(pick ?up|collect|collection|take ?away|take ?out)\b/,
    say: ({ settings: s }) => ({
      text: `Yes. Choose Pickup at checkout, there is no fee. Food usually takes ${waitLine(s)}, and you collect it from ${brand.address}.${s.acceptingOrders ? '' : ` ${closedLine(s)}`}`,
      links: [MAP_LINK],
    }),
  },
  {
    when: /\b(pay|payment|paying|cards?|cash|cod|visa|mastercard|debit|credit|jazz ?cash|easy ?paisa|bank transfer)\b/,
    say: ({ settings: s }) => ({
      text: s.cardPaymentsEnabled
        ? 'By card on this website, or in cash: on delivery, or when you pick up.'
        : 'In cash for now: on delivery, or when you pick up.',
    }),
  },
  {
    when: /\b(open|opens|opening|close|closes|closed|closing|hours?|timings?|kab tak|khula)\b/,
    say: ({ settings: s }) => ({ text: `${brand.hours}. ${s.acceptingOrders ? 'The kitchen is taking orders right now.' : closedLine(s)}` }),
  },
  {
    when: /\b(deliver\w*|rider|shipping|areas?|how long|how fast|how soon|minutes|eta|kitna time|kitni der)\b/,
    say: deliveryAnswer,
  },
  {
    when: /\b(address|location|located|directions?|map|branch|where are you|where is (the )?(shop|restaurant|store)|kahan)\b/,
    say: () => ({ text: `We are at ${brand.address}.`, links: [MAP_LINK] }),
  },
  {
    when: /\b(phone|call|number|contact|whatsapp|email)\b/,
    say: () => ({ text: `Call us on ${brand.phone.display}. ${brand.hours}.`, links: [PHONE_LINK] }),
  },
  {
    when: /\b(tax|gst|service charge|extra charges?)\b/,
    say: ({ settings: s }) => ({
      text: `We add ${Math.round(s.taxRate * 100)}% tax. Delivery is ${formatPKR(s.deliveryFee)}, and pickup has no fee. You see the total before you order.`,
    }),
  },
  {
    when: /\bhow (do|can|to|does)\b.*\b(order|work)\b|\bplace an order\b/,
    say: () => ({ text: 'Tap the plus on any dish, here or on the menu. When you are done, open checkout, tell us where to bring it, and choose how to pay.', links: [MENU_LINK] }),
  },
  {
    when: /\b(no|without|extra|less|remove|on the side)\b.*\b(onions?|sauce|cheese|mayo|tomato\w*|lettuce|salt|garlic|toppings?)\b/,
    say: () => ({ text: 'Open the dish and write it under "Anything to change?". The note goes to the kitchen with your order.', links: [MENU_LINK] }),
  },
  {
    when: /\b(who are you|your name|are you (a )?(real|robot|bot|person|machine)|what can you do|help)\b/,
    say: () => ({ text: `I am ${brand.assistant.name}, the helper on this website. I know the menu, the prices and how ordering works. For anything else, a person answers the phone.`, links: [PHONE_LINK] }),
  },
]

/** Places people name that are not a neighbourhood. */
const NO_AREA = /\b(my|me|us|home|house|office|door|place|address|here|today|tonight|now|work)\b/

function deliveryAnswer({ settings: s }: Facts, q: string): Answer {
  const terms = `Delivery is ${formatPKR(s.deliveryFee)} and usually takes ${waitLine(s)}.${s.acceptingOrders ? '' : ` ${closedLine(s)}`}`
  const area = brand.deliveryAreas.find((a) => q.includes(clean(a)))
  if (area) return { text: `Yes, we deliver to ${area}. ${terms}` }
  const asked = /\bdeliver\w* (?:to|in|at) ([a-z ]+)/.exec(q)?.[1]
  const covers = `We deliver to ${list(brand.deliveryAreas)}.`
  if (asked && !NO_AREA.test(asked)) return { text: `That one is not on my list. ${covers} Call us if you are close by.`, links: [PHONE_LINK] }
  return { text: /\b(areas?|where)\b/.test(q) ? `${covers} ${terms}` : `${terms} ${covers}` }
}

const SMALL_TALK: [RegExp, string][] = [
  [/^(hi+|hey+|hello+|hola|salam|salaam|assalam\w*|aoa|as salam\w*|good (morning|afternoon|evening))\b/, 'Hello! What are you hungry for? You can say things like "spicy pizza" or "burgers under 600".'],
  [/^(thanks?|thank you|thx|shukriya|great|perfect|nice|ok|okay|cool|awesome)\b/, 'My pleasure. Shout if you need anything else.'],
  [/^(bye|goodbye|see you|khuda hafiz|allah hafiz)\b/, 'Enjoy your meal. Come back hungry.'],
]

/** Words that say nothing about the food itself. */
const FILLER = new Set(('a an and any are at be can could do does eat eating feel feeling find food for from get give good got has have hey hi hello how hungry i id if ill im in is it its kind like long '
  + 'looking make me meal much my need of on one or order our please pls price prices cost costs rate rates recommend recommendation recommendations rs pkr rupees see sell serve serving show some someone something so tell than that the '
  + 'their them there these thing things this those to today tonight too try us very want wanna was we what whats which who will with would you your yours yes dish dishes items item options option menu list all '
  + 'love craving crave mood kuch chahiye hai kya ka ki ke mujhe do dikhao batao kitne kitna best popular famous favourite favorite favourites favorites top suggest suggestion suggestions signature special must should '
  + 'cheap cheapest cheaper budget affordable sasta sasti lowest expensive under below less within max maximum upto up more over above least most only just around about between '
  + 'but also then now only spicy spice spicier spiciest hot hottest mirchi mirch teekha tikha fiery mild kids kid children non not no without meat meatless').split(' '))

const has = (q: string, pattern: RegExp) => pattern.test(q)

function dishAnswer(asked: string, { menu }: Facts): Answer | null {
  // "Spicy, but not pizza"
  const refused = /\b(?:not|no|except) (?:a |any )?([a-z]+)\b/.exec(asked)
  const unwanted = refused && !FILLER.has(refused[1]) ? search(menu, [refused[1]]) : null
  const q = unwanted ? asked.replace(refused![0], ' ').replace(/\s+/g, ' ') : asked
  const limit = /\b(?:under|below|less than|within|max|maximum|up ?to|cheaper than|not more than|only have|budget(?: is| of)?)\s*(?:rs|pkr|rupees)?\s*(\d{2,5})\b/.exec(q)
    ?? /\b(?:rs|pkr) ?(\d{2,5})\b/.exec(q) ?? /\b(\d{2,5}) ?(?:rs|pkr|rupees|rupay)\b/.exec(q)
  const most = limit ? Number(limit[1]) : null
  const mild = has(q, /\b(mild|kids?|children)\b|\b(not|no|non|less|without) (?:(?:too|very|so|much) )?(spicy|spice|hot|mirch\w*)\b/)
  const spicy = !mild && has(q, /\b(spic(y|e|ier|iest)|hot|hottest|mirchi?|teekha|tikha|fiery)\b/)
  const vegetarian = has(q, /\b(veg|veggies?|vegetarian|vegetables?|meatless|sabzi)\b|\b(no|without) (meat|chicken|beef)\b/) && !has(q, /\bnon ?veg\w*/)
  const cheap = has(q, /\b(cheap(est|er)?|budget|affordable|sast[ai]|lowest)\b/)
  const popular = has(q, /\b(popular|best|famous|favou?rites?|recommend\w*|suggest\w*|signature|must|top|special)\b|\bwhat should i\b|\bsurprise\b/) && !has(q, /\bspecial pizzas?\b/)
  const filtered = most !== null || mild || spicy || vegetarian || cheap || popular

  const words = q.replace(/\bspecial pizza\b/, 'specialpizza').split(' ')
    .map((w) => (w === 'specialpizza' ? 'special pizza' : w === 'thirsty' ? 'drinks' : w))
    .filter((w) => w && !FILLER.has(w) && !/^\d{3,5}$/.test(w) && !/^(veg|veggies|vegetarian|vegetables?|sabzi|surprise)$/.test(w))
    .filter((w) => !(vegetarian && /^(chicken|beef)$/.test(w)))

  const found = words.length ? search(menu, words) : null
  if (!filtered && !found) return null

  let pool = found ?? menu.filter((c) => !/drink/i.test(c.name)).flatMap((c) => c.menuItems)
  const keep = (test: (d: MenuItem) => boolean) => { pool = pool.filter(test) }
  if (unwanted) keep((d) => !unwanted.includes(d))
  if (most !== null) keep((d) => d.price <= most)
  if (vegetarian) keep((d) => d.vegetarian)
  if (spicy && found && pool.length && pool.length <= 3 && pool.every((d) => d.spiceLevel < 2 && !d.vegetarian)) {
    return { text: `Not really. ${pool.length > 1 ? 'These have' : `${pool[0].name} has`} little or no chilli.`, dishIds: pool.map((d) => d.id) }
  }
  if (spicy) keep((d) => d.spiceLevel >= 2)
  if (mild) keep((d) => d.spiceLevel === 0)
  if (popular && pool.some((d) => d.featured)) keep((d) => d.featured)
  if (cheap) pool = [...pool].sort((a, b) => a.price - b.price).slice(0, 6)
  else if (spicy) pool = [...pool].sort((a, b) => b.spiceLevel - a.spiceLevel)
  pool = [...pool].sort((a, b) => Number(b.available) - Number(a.available))

  const wanted = most !== null ? `up to ${formatPKR(most)}` : ''
  if (pool.length === 0) {
    return { text: `Nothing on our menu fits that${wanted ? ` ${wanted}` : ''}. Try something wider, or have a look around.`, links: [MENU_LINK] }
  }
  const dishIds = pool.map((d) => d.id)
  if (pool.length === 1) {
    const [d] = pool
    return { text: `${d.name}, ${formatPKR(d.price)}.${d.available ? '' : ' It is sold out today.'} ${d.description ?? ''}`.trim(), dishIds }
  }
  const category = menu.find((c) => pool.every((d) => c.menuItems.includes(d)))?.name
  const noun = category ?? (words.length === 1 ? words[0][0].toUpperCase() + words[0].slice(1) : undefined)
  const title = popular && !found ? 'Our favourites' : wanted ? `${noun ?? 'Dishes'} ${wanted}` : cheap ? 'Kind to your wallet'
    : vegetarian ? 'Without meat' : spicy ? 'With a kick' : mild ? 'Nice and mild' : noun ?? 'Take your pick'
  const text = popular && !found ? 'These are the ones we put forward first.'
    : spicy ? 'Hottest first. More chillies means more heat.'
      : mild ? 'None of these are spicy.'
        : vegetarian ? 'These are marked vegetarian on our menu.'
          : cheap ? 'Lowest price first.'
            : `I found ${pool.length} for you. Tap one to read more.`
  return { text, title, dishIds }
}

/** All words together first, then the dishes that match most of them. */
function search(menu: Category[], words: string[]) {
  const dishes = (query: string) => searchMenu(menu, query).flatMap((c) => c.menuItems)
  const single = (w: string) => (dishes(w).length ? w : w.replace(/e?s$/, (end) => (end === 'es' ? 'e' : '')))
  const exact = dishes(words.map(single).join(' '))
  if (exact.length) return exact
  const score = new Map<MenuItem, number>()
  for (const w of words) if (w.length > 2) for (const d of dishes(single(w))) score.set(d, (score.get(d) ?? 0) + 1)
  const most = Math.max(0, ...score.values())
  // One stray word in a long question is not a match.
  if (most === 0 || most * 2 < words.length) return null
  return [...score].filter(([, n]) => n === most).map(([d]) => d)
}

function menuAnswer(q: string, { menu }: Facts): Answer | null {
  if (!/\b(menu|categories|what do you (have|sell|serve|offer)|what (all )?is there|whats there)\b/.test(q)) return null
  return { text: `We make ${list(menu.filter((c) => c.menuItems.length).map((c) => c.name.replace(/ & /g, ', ').toLowerCase()))}. Name one and I will show you.`, links: [MENU_LINK] }
}

/** Answers from the menu and the settings. Null when the question goes beyond them. */
export function answerLocally(question: string, facts: Facts): Answer | null {
  const q = clean(question)
  if (!q) return null
  // Only the opening words matter here: "hi, any burgers?" is about burgers.
  const small = SMALL_TALK.find(([when]) => when.test(q))
  if (small && q.split(' ').length <= 3) {
    const rest = q.replace(small[0], '').trim()
    if (!rest || !dishAnswer(rest, facts)) return { text: small[1] }
  }
  const fact = FACTS.find(({ when }) => when.test(q))
  if (fact) return fact.say(facts, q)
  // We know of no offers, and a search for "deal" must not invent one.
  if (/\b(deals?|discounts?|offers?|coupons?|promo\w*|vouchers?)\b/.test(q)) return null
  if (facts.menu.length === 0) return { text: 'I cannot get to the menu right now. Try again in a moment, or call us.', links: [PHONE_LINK] }
  return dishAnswer(q, facts) ?? menuAnswer(q, facts)
}

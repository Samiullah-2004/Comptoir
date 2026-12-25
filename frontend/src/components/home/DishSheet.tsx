import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion, type Variants } from 'framer-motion'
import { flyToCart } from '../../lib/flyToCart'
import { EASE } from '../../lib/motion'
import { formatPKR } from '../../lib/pricing'
import type { MenuItem } from '../../types'
import Counter from '../Counter'
import DishPhoto from '../DishPhoto'
import NumberTicker from '../motion/NumberTicker'
import { flyBackToCard, flyIntoSheet } from '../motion/photoFlight'
import Sheet from '../Sheet'
import { ChiliIcon, LeafIcon } from '../icons'

const SPICE = ['', 'Mild', 'Spicy', 'Very spicy']
const QUICK_NOTES = ['Less spicy', 'Extra spicy', 'No onions', 'Sauce on the side']

/** The words follow the photo in, one after the other. */
const cascade: Variants = { shown: { transition: { delayChildren: 0.1, staggerChildren: 0.045 } } }
const item: Variants = { hidden: { opacity: 0, y: 22 }, shown: { opacity: 1, y: 0, transition: { duration: 0.42, ease: EASE } } }

interface Props {
  dish: MenuItem | null
  categoryName?: string
  onClose: () => void
  onAdd: (dish: MenuItem, quantity: number, note: string) => void
}

export default function DishSheet({ dish, categoryName, onClose, onAdd }: Props) {
  // Keep the last dish so the sheet has content while it slides away.
  const [last, setLast] = useState(dish)
  if (dish && dish !== last) setLast(dish)
  const shown = dish ?? last
  if (!shown) return null
  return <DishDetails key={shown.id} dish={shown} open={!!dish} categoryName={categoryName} onClose={onClose} onAdd={onAdd} />
}

function DishDetails({ dish, open, categoryName, onClose, onAdd }: Omit<Props, 'dish'> & { dish: MenuItem; open: boolean }) {
  const [quantity, setQuantity] = useState(1)
  const [note, setNote] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const isDrink = /drink/i.test(categoryName ?? '')
  // The button stays on screen while the sheet slides away. A double click must not order twice.
  const added = useRef(false)
  useEffect(() => { if (open) added.current = false }, [open])

  // The photo comes out of its card, and goes back there unless it went to the cart.
  const photo = useRef<HTMLDivElement>(null)
  const out = useRef(false)
  const { id } = dish
  useLayoutEffect(() => {
    const el = photo.current
    if (!el) return
    if (!open) {
      if (out.current && !added.current) flyBackToCard(id, el)
      out.current = false
      return
    }
    const flight = flyIntoSheet(id, el)
    out.current = flight !== null
    return () => flight?.end()
  }, [open, id])

  function add() {
    if (!open || added.current) return
    added.current = true
    void flyToCart(photo.current)
    onAdd(dish, quantity, note)
    setQuantity(1)
    setNote('')
  }

  function toggleNote(text: string) {
    const parts = note.split(',').map((p) => p.trim()).filter(Boolean)
    const has = parts.some((p) => p.toLowerCase() === text.toLowerCase())
    setNote((has ? parts.filter((p) => p.toLowerCase() !== text.toLowerCase()) : [...parts, text]).join(', ').slice(0, 140))
  }

  return (
    <Sheet
      open={open} onClose={onClose} title={dish.name} hideTitle side="center" width="sm:max-w-[860px]"
      footer={
        <div className="flex items-center gap-3">
          <Counter value={quantity} onChange={setQuantity} label={dish.name} />
          <button type="button" disabled={!dish.available} onClick={add} className="btn btn-primary flex-1 whitespace-nowrap px-5! text-[17px]">
            {dish.available ? <><span>Add<span className="max-[430px]:hidden"> to order</span></span> <NumberTicker value={dish.price * quantity} format={formatPKR} /></> : 'Sold out today'}
          </button>
        </div>
      }
    >
      <div className="sm:grid sm:grid-cols-2">
        <div className="flex items-center justify-center bg-(--color-slate) sm:min-h-[430px]">
          <DishPhoto ref={photo} url={dish.imageUrl} alt={dish.name} size={460} eager turns className="max-w-[440px] sm:max-w-none sm:[mask-image:linear-gradient(transparent,#000_7%,#000_93%,transparent)]" />
        </div>
        <motion.div variants={cascade} initial="hidden" animate="shown" className="p-5 sm:p-8 sm:pt-12">
          <motion.h2 variants={item} className="font-display text-[2.1rem] leading-[1.05] sm:pr-10 sm:text-[2.6rem]">{dish.name}</motion.h2>
          <motion.p variants={item} className="mt-2 text-xl font-bold text-accent-fg">{formatPKR(dish.price)}</motion.p>
          {dish.description && <motion.p variants={item} className="mt-3 max-w-prose text-[17px] leading-relaxed text-text-secondary">{dish.description}</motion.p>}
          {(dish.spiceLevel > 0 || dish.vegetarian) && (
            <motion.ul variants={item} className="mt-4 flex flex-wrap gap-x-5 gap-y-2 font-semibold">
              {dish.spiceLevel > 0 && <li className="flex items-center gap-1.5"><ChiliIcon className="h-5 w-5 text-tomato" />{SPICE[dish.spiceLevel]}</li>}
              {dish.vegetarian && <li className="flex items-center gap-1.5"><LeafIcon className="h-5 w-5 text-success" />Vegetarian</li>}
            </motion.ul>
          )}
          {!isDrink && dish.available && (
            <motion.div variants={item} className="mt-6">
              <label htmlFor="dish-note" className="font-bold">Anything to change?</label>
              <div className="my-2.5 flex flex-wrap gap-2">
                {QUICK_NOTES.map((q) => {
                  const on = note.toLowerCase().includes(q.toLowerCase())
                  return (
                    <button key={q} type="button" aria-pressed={on} onClick={() => toggleNote(q)} className={`h-11 rounded-full border-[1.5px] px-4 text-[15px] font-semibold transition-[background-color,border-color,color,transform] duration-200 active:scale-95 ${on ? 'border-accent bg-accent text-on-accent' : 'border-border hover:border-accent-fg'}`}>
                      {q}
                    </button>
                  )
                })}
              </div>
              <input id="dish-note" ref={input} value={note} onChange={(e) => setNote(e.target.value)} maxLength={140} placeholder="Write a note for the kitchen" className="input-field" />
            </motion.div>
          )}
        </motion.div>
      </div>
    </Sheet>
  )
}

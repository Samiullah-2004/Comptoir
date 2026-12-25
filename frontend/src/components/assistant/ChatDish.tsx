import { useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { useCart } from '../../context/CartContext'
import { flyToCart } from '../../lib/flyToCart'
import { formatPKR } from '../../lib/pricing'
import type { MenuItem } from '../../types'
import Counter from '../Counter'
import DishPhoto from '../DishPhoto'
import { DishTraits } from '../home/DishCard'
import { PlusIcon } from '../icons'

export default function ChatDish({ dish }: { dish: MenuItem }) {
  const { items, quantityByDish, addItem, updateQuantity } = useCart()
  const photo = useRef<HTMLDivElement>(null)
  const quantity = quantityByDish[dish.id] ?? 0

  function add() {
    addItem({ menuItemId: dish.id, name: dish.name, price: dish.price, imageUrl: dish.imageUrl })
    // On a phone the cart is behind the chat, and the checkout button here counts along instead.
    if (window.matchMedia('(min-width: 640px)').matches) flyToCart(photo.current)
  }

  /** The plain dish first, then any with a note. */
  function change(next: number) {
    const mine = items.filter((l) => l.menuItemId === dish.id)
    const line = mine.find((l) => !l.note) ?? mine.at(-1)
    if (next > quantity || !line) add()
    else updateQuantity(line.lineId, line.quantity - 1)
  }

  return (
    <li className="group relative flex items-center gap-3 py-2.5 max-[379px]:gap-2">
      <div className={`w-16 shrink-0 max-[379px]:w-12 ${dish.available ? '' : 'opacity-60 grayscale'}`}><DishPhoto ref={photo} url={dish.imageUrl} alt="" size={64} className="rounded-[14px]" /></div>
      <div className="min-w-0 flex-1">
        <Link to={`/?dish=${dish.id}`} className="font-bold leading-tight outline-offset-4 after:absolute after:inset-0 after:content-['']">{dish.name}</Link>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[15px]">
          <span className="font-semibold text-accent-fg">{dish.available ? formatPKR(dish.price) : 'Sold out today'}</span>
          <DishTraits dish={dish} />
        </p>
      </div>
      {dish.available && (
        <AnimatePresence mode="popLayout" initial={false}>
          {quantity > 0 ? (
            <motion.div key="stepper" className="relative z-10 shrink-0" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.16 }}>
              <Counter value={quantity} min={0} onChange={change} label={dish.name} />
            </motion.div>
          ) : (
            <motion.button
              key="add" type="button" onClick={add} aria-label={`Add ${dish.name} to your order`}
              initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.16 }} whileTap={{ scale: 0.88 }}
              className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent transition-colors hover:bg-accent-hover"
            >
              <PlusIcon />
            </motion.button>
          )}
        </AnimatePresence>
      )}
    </li>
  )
}

import { memo, useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { SPRING, useReducedMotion } from '../../lib/motion'
import { formatPKR } from '../../lib/pricing'
import type { MenuItem } from '../../types'
import Counter from '../Counter'
import DishPhoto from '../DishPhoto'
import { burst } from '../motion/burst'
import { useReveal } from '../motion/reveal'
import { useTilt } from '../motion/tilt'
import { ChiliIcon, LeafIcon, PlusIcon } from '../icons'

interface Props {
  dish: MenuItem
  quantity: number
  onOpen: (dish: MenuItem) => void
  onAdd: (dish: MenuItem, photo: HTMLElement | null) => void
  onQuantity: (dish: MenuItem, quantity: number) => void
  /** Tight horizontal row, for drinks. */
  compact?: boolean
}

export function DishTraits({ dish, className = '' }: { dish: MenuItem; className?: string }) {
  if (!dish.spiceLevel && !dish.vegetarian) return null
  return (
    <span className={`items-center gap-1 ${className || 'inline-flex'}`}>
      {dish.vegetarian && <span title="Vegetarian" className="text-success"><LeafIcon className="h-[18px] w-[18px]" /><span className="sr-only">Vegetarian</span></span>}
      {dish.spiceLevel > 0 && (
        <span title={`Spice level ${dish.spiceLevel} of 3`} className="inline-flex text-tomato">
          {Array.from({ length: dish.spiceLevel }, (_, i) => <ChiliIcon key={i} className="-ml-1.5 h-[18px] w-[18px] first:ml-0" />)}
          <span className="sr-only">Spice level {dish.spiceLevel} of 3</span>
        </span>
      )}
    </span>
  )
}

/** The stepper, clipped down to its own plus button. */
const CLOSED = 'inset(0px 0px 0px 72px round 22px)'
const OPEN = 'inset(0px 0px 0px 0px round 22px)'

/** A plus that opens into a stepper. The plus itself never moves, so a second tap adds one more. */
function OrderButton({ dish, quantity, onAdd, onQuantity }: { dish: MenuItem; quantity: number; onAdd: () => void; onQuantity: (quantity: number) => void }) {
  const wrap = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const added = quantity > 0
  // The button that was pressed is replaced, so hand the focus to the one that took its place.
  const refocus = useRef(false)
  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    wrap.current?.querySelector<HTMLElement>(added ? '[role=group] button:last-child' : '[data-add]')?.focus({ preventScroll: true })
  }, [added])

  return (
    <div ref={wrap} className="relative z-10 flex h-11 shrink-0 justify-end">
      {!added && (
        <button
          type="button" data-add onClick={(e) => { refocus.current = true; burst(e.currentTarget); onAdd() }} aria-label={`Add ${dish.name} to your order`}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-on-accent shadow-[0_6px_16px_-4px_rgba(0,0,0,0.6)] transition-[background-color,transform] duration-200 hover:bg-accent-hover active:scale-90 [&>svg]:transition-transform [&>svg]:duration-300 hover:[&>svg]:rotate-90"
        >
          <PlusIcon className="h-4 w-4" />
        </button>
      )}
      <AnimatePresence mode="popLayout" anchorX="right" initial={false}>
        {added && (
          <motion.div key="stepper" initial={{ clipPath: CLOSED }} animate={{ clipPath: OPEN }} exit={{ clipPath: CLOSED, pointerEvents: 'none' }} transition={reduced ? { duration: 0 } : SPRING}>
            <Counter value={quantity} min={0} onChange={(q) => { refocus.current = q === 0; onQuantity(q) }} label={dish.name} className="bg-accent! text-on-accent! [&_button:hover]:bg-accent-hover!" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Memoised: typing in search or scrolling must not re-render 44 of these. */
const DishCard = memo(function DishCard({ dish, quantity, onOpen, onAdd, onQuantity, compact }: Props) {
  const card = useRef<HTMLElement>(null)
  const plate = useRef<HTMLDivElement>(null)
  const photo = useRef<HTMLDivElement>(null)
  useReveal(card, dish.id)
  useTilt(card, plate)

  const control = dish.available && <OrderButton dish={dish} quantity={quantity} onAdd={() => onAdd(dish, photo.current)} onQuantity={(q) => onQuantity(dish, q)} />
  const pressed = 'transition-transform duration-200 ease-out group-has-[h3_button:active]:scale-[0.96]'

  const name = (
    <button type="button" onClick={() => onOpen(dish)} className="text-left font-bold leading-tight outline-offset-4 after:absolute after:inset-0 after:content-['']">
      {dish.name}
    </button>
  )

  if (compact) {
    return (
      <article ref={card} className="group relative flex items-center gap-3 rounded-[20px] bg-surface p-2.5 pr-3">
        <div className={`w-18 shrink-0 [perspective:400px] ${pressed} ${dish.available ? '' : 'opacity-60 grayscale'}`}>
          <div ref={plate} data-dish-photo={dish.id}><DishPhoto ref={photo} url={dish.imageUrl} alt="" size={72} className="rounded-[14px]" /></div>
        </div>
        <div className="min-w-0 flex-1">
          <h3>{name}</h3>
          <p className="mt-0.5 font-semibold text-accent-fg">{dish.available ? formatPKR(dish.price) : 'Sold out today'}</p>
        </div>
        {control}
      </article>
    )
  }

  return (
    <article ref={card} className="group relative flex flex-col">
      <div className={`${pressed} ${dish.available ? '' : 'opacity-60'}`}>
        <div className="[perspective:900px]">
          <div ref={plate} data-dish-photo={dish.id} className="relative rounded-[24px]">
            <DishPhoto
              ref={photo} url={dish.imageUrl} alt="" size={330} turns className="rounded-[24px]"
              imgClassName={dish.available ? '' : 'grayscale'}
            />
            {/* Light on the plate, moved by the mouse. */}
            <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
              <span data-glare className="absolute inset-0 bg-[radial-gradient(closest-side,rgb(255_255_255/0.2),transparent)] opacity-0" />
            </span>
          </div>
        </div>
      </div>
      <div className="flex flex-1 flex-col px-1 pt-3">
        <h3 className="text-[15px] sm:text-lg">{name}</h3>
        {dish.description && <p className="mt-1 hidden text-[15px] leading-snug text-text-secondary sm:line-clamp-2">{dish.description}</p>}
        <p className="mt-1.5 flex items-center gap-2 sm:mt-2">
          <span className="font-bold text-accent-fg sm:text-lg">{dish.available ? formatPKR(dish.price) : 'Sold out today'}</span>
          <DishTraits dish={dish} />
        </p>
      </div>
      {/* Pinned to the corner of the photo, so opening the stepper never moves the text. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex aspect-square items-end justify-end p-2 *:pointer-events-auto sm:p-3">{control}</div>
    </article>
  )
})

export default DishCard

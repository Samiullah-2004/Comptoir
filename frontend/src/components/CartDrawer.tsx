import { useMemo } from 'react'
import { AnimatePresence } from 'framer-motion'
import { useQuery } from '@apollo/client/react'
import { useNavigate } from 'react-router-dom'
import { useCart, type CartLine } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import { GET_CATEGORIES } from '../graphql/queries'
import { useCartCheck } from '../hooks/useCartCheck'
import { useStoreSettings } from '../hooks/useStoreSettings'
import { formatPKR } from '../lib/pricing'
import type { Category } from '../types'
import Counter from './Counter'
import DishPhoto from './DishPhoto'
import CollapseItem from './motion/CollapseItem'
import NumberTicker from './motion/NumberTicker'
import PriceChanges from './PriceChanges'
import Sheet from './Sheet'
import Wobble from './motion/Wobble'
import { PlusIcon } from './icons'

/** One editable row. Shared by the drawer and the checkout page. */
export function CartLineRow({ line, soldOut = false }: { line: CartLine; soldOut?: boolean }) {
  const { updateQuantity, removeItem, restoreLine } = useCart()
  const { toast } = useToast()

  function change(quantity: number) {
    if (quantity > 0) {
      updateQuantity(line.lineId, quantity)
      return
    }
    removeItem(line.lineId)
    toast(`${line.name} removed`, { tone: 'info', action: { label: 'Undo', onClick: () => restoreLine(line) } })
  }

  return (
    <CollapseItem className="group/line">
      <div className="flex items-center gap-3 border-b border-border py-3 group-last/line:border-b-0">
        <div className="w-16 shrink-0"><DishPhoto url={line.imageUrl} alt="" size={64} eager className="rounded-2xl" /></div>
        <div className="min-w-0 flex-1">
          <p className="font-bold leading-tight">{line.name}</p>
          {line.note && <p className="mt-0.5 text-sm text-text-secondary">{line.note}</p>}
          {soldOut
            ? <p className="mt-1 font-semibold text-tomato">Sold out today</p>
            : <p className="mt-1 font-semibold text-accent-fg"><NumberTicker value={line.price * line.quantity} format={formatPKR} /></p>}
        </div>
        {soldOut
          ? <button type="button" onClick={() => change(0)} aria-label={`Remove ${line.name}`} className="h-11 shrink-0 rounded-full border-[1.5px] border-border px-4 text-[15px] font-bold hover:border-accent-fg">Remove</button>
          : <Counter value={line.quantity} onChange={change} min={0} label={line.name} />}
      </div>
    </CollapseItem>
  )
}

export default function CartDrawer() {
  const { items, count, total, drawerOpen, setDrawerOpen, addItem } = useCart()
  const navigate = useNavigate()
  const settings = useStoreSettings()
  const { data } = useQuery<{ categories: Category[] }>(GET_CATEGORIES, { skip: !drawerOpen })
  const { soldOut, priceChanges } = useCartCheck(data?.categories)

  // Something to drink, or something on the side: whichever the order lacks.
  const suggestions = useMemo(() => {
    if (!data || items.length === 0) return []
    const inCart = new Set(items.map((i) => i.menuItemId))
    return data.categories
      .filter((c) => /drink|fries|side/i.test(c.name) && !c.menuItems.some((m) => inCart.has(m.id)))
      .flatMap((c) => c.menuItems.filter((m) => m.available).sort((a, b) => a.price - b.price).slice(0, 2))
      .slice(0, 3)
  }, [data, items])

  function leave(path: string) {
    setDrawerOpen(false)
    navigate(path)
  }

  return (
    <Sheet
      open={drawerOpen} onClose={() => setDrawerOpen(false)} title={count ? `Your order (${count})` : 'Your order'}
      footer={items.length > 0 && (
        <>
          <div className="mb-1 flex items-baseline justify-between text-lg font-bold">
            <span>Subtotal</span>
            <NumberTicker value={total} format={formatPKR} />
          </div>
          <p className="mb-4 text-sm text-text-secondary">
            Plus {Math.round(settings.taxRate * 100)}% tax. Delivery is {formatPKR(settings.deliveryFee)}, pickup is free.
          </p>
          <button type="button" onClick={() => leave('/checkout')} className="btn btn-primary w-full text-lg">Go to checkout</button>
        </>
      )}
    >
      {items.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center px-8 py-16 text-center">
          <Wobble className="mb-6 w-28" />
          <p className="text-xl font-bold">Nothing here yet</p>
          <p className="mb-6 mt-1 text-text-secondary">Add a dish and it will show up here.</p>
          <button type="button" onClick={() => leave('/')} className="btn btn-primary">See the menu</button>
        </div>
      ) : (
        <div className="px-5 pb-6 sm:px-6">
          <PriceChanges changes={priceChanges} className="mb-2" />
          <ul>
            <AnimatePresence initial={false}>
              {items.map((line) => <CartLineRow key={line.lineId} line={line} soldOut={soldOut.includes(line)} />)}
            </AnimatePresence>
          </ul>
          {suggestions.length > 0 && (
            <section className="mt-5 rounded-[20px] bg-raised p-4">
              <h3 className="mb-2 font-bold">Goes well with this</h3>
              <ul>
                <AnimatePresence initial={false}>
                  {suggestions.map((dish) => (
                    <CollapseItem key={dish.id} from={0} to={0}>
                      <div className="flex items-center gap-3 py-1.5">
                        <div className="w-12 shrink-0"><DishPhoto url={dish.imageUrl} alt="" size={48} className="rounded-xl" /></div>
                        <span className="min-w-0 flex-1 font-semibold leading-tight">{dish.name}</span>
                        <span className="text-sm font-semibold text-accent-fg">{formatPKR(dish.price)}</span>
                        <button
                          type="button" aria-label={`Add ${dish.name}`} className="icon-btn bg-accent text-on-accent transition-transform hover:bg-accent-hover! active:scale-90"
                          onClick={() => addItem({ menuItemId: dish.id, name: dish.name, price: dish.price, imageUrl: dish.imageUrl })}
                        >
                          <PlusIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </CollapseItem>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          )}
        </div>
      )}
    </Sheet>
  )
}

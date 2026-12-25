import { motion } from 'framer-motion'
import { EASE } from '../../lib/motion'
import type { SalesSummary } from '../../types'
import DishPhoto from '../DishPhoto'
import { money, rangeName } from './format'

export default function TopDishes({ summary }: { summary: SalesSummary }) {
  const [first] = summary.topDishes
  if (!first) return null
  return (
    <section aria-labelledby="top-dishes" className="min-w-0 rounded-[28px] bg-surface p-4 sm:p-6">
      <h2 id="top-dishes" className="text-xl font-extrabold text-balance">{first.name} sells best</h2>
      <p className="mb-3 mt-0.5 text-text-secondary">Portions sold, {rangeName(summary.byDay.length)}</p>
      <ol>
        {summary.topDishes.map((dish, i) => (
          <li key={dish.menuItemId} className="flex items-center gap-3 py-2 sm:gap-4">
            <span aria-hidden className="w-5 text-right font-bold tabular-nums text-text-secondary max-sm:hidden">{i + 1}</span>
            <div className="w-12 shrink-0 sm:w-14"><DishPhoto url={dish.imageUrl} alt="" size={56} shape="disc" className="rounded-full" /></div>
            <div className="min-w-0 flex-1">
              <p className="font-bold leading-tight">{dish.name}</p>
              <motion.div aria-hidden initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.5, delay: i * 0.03, ease: EASE }} className="mt-2 h-2 origin-left rounded-r-[4px] bg-accent transition-[width] duration-500 ease-out" style={{ width: `${(dish.quantity / first.quantity) * 100}%` }} />
            </div>
            <p className="w-20 shrink-0 text-right leading-tight sm:w-24">
              <span className="block font-bold">{dish.quantity} sold</span>
              <span className="mt-1 block text-[15px] text-text-secondary">{money(dish.sales)}</span>
            </p>
          </li>
        ))}
      </ol>
    </section>
  )
}

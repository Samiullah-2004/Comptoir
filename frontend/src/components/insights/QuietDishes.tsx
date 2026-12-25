import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { SalesSummary } from '../../types'
import DishPhoto from '../DishPhoto'
import { rangeName } from './format'

const FIRST = 6

export default function QuietDishes({ summary }: { summary: SalesSummary }) {
  const [all, setAll] = useState(false)
  const dishes = summary.unsoldDishes
  const period = rangeName(summary.byDay.length)
  const shown = all ? dishes : dishes.slice(0, FIRST)

  return (
    <section aria-labelledby="quiet-dishes" className="rounded-[28px] bg-surface p-4 sm:p-6">
      <h2 id="quiet-dishes" className="text-xl font-extrabold text-balance">
        {dishes.length === 0 ? 'Every dish sold at least once' : `${dishes.length} ${dishes.length === 1 ? 'dish' : 'dishes'} nobody ordered`}
      </h2>
      <p className="mt-0.5 text-text-secondary">
        {dishes.length === 0 ? `Nothing on the menu went unordered ${period === 'today' ? period : `in ${period}`}.` : `On the menu, but not sold ${period === 'today' ? period : `in ${period}`}`}
      </p>
      {dishes.length > 0 && (
        <>
          <ul className="mt-4 grid gap-x-4 gap-y-3 min-[420px]:grid-cols-2">
            {shown.map((d) => (
              <li key={d.id} className="flex items-center gap-3">
                <div className="w-10 shrink-0"><DishPhoto url={d.imageUrl} alt="" size={40} shape="disc" className="rounded-full" /></div>
                <span className="min-w-0 font-semibold leading-tight">{d.name}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/admin/menu" className="btn btn-secondary">Edit the menu</Link>
            {dishes.length > FIRST && (
              <button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)} className="min-h-12 rounded-full px-4 font-bold text-accent-fg hover:bg-raised">
                {all ? 'Show fewer' : `Show all ${dishes.length}`}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}

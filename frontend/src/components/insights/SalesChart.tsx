import { useMemo } from 'react'
import type { SalesSummary } from '../../types'
import BarsChart from './BarsChart'
import NumbersTable from './NumbersTable'
import { money, openHours, rangeName, salesBars } from './format'

/** Sales over the chosen period: by hour for one day, by week for a long stretch, otherwise by day. */
export default function SalesChart({ summary }: { summary: SalesSummary }) {
  const days = summary.byDay.length
  const unit = days === 1 ? 'hour' : days > 31 ? 'week' : 'day'
  const { bars, best, highlight } = useMemo(() => {
    const bars = summary.byDay.length === 1 ? openHours(summary.byHour) : salesBars(summary.byDay)
    const best = bars.reduce((a, b) => (b.sales > a.sales ? b : a))
    return { bars, best, highlight: [best.key] }
  }, [summary])
  const title = `Best ${unit}: ${best.name === 'Today so far' ? 'today' : best.name}`

  return (
    <section aria-labelledby="sales-chart" className="min-w-0">
      <h2 id="sales-chart" className="text-xl font-extrabold">{title}</h2>
      <p className="mb-4 mt-0.5 text-text-secondary">Sales by {unit}, {rangeName(days)}, in rupees</p>
      <BarsChart bars={bars} measure="sales" highlight={highlight} label={`Sales by ${unit}. ${title}, ${money(best.sales)}.`} className="h-60 sm:h-72 lg:h-88" />
      <NumbersTable bars={bars} first={unit[0].toUpperCase() + unit.slice(1)} caption={`Sales by ${unit}, ${rangeName(days)}`} />
    </section>
  )
}

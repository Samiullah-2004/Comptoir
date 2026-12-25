import { useMemo } from 'react'
import type { SalesSummary } from '../../types'
import BarsChart from './BarsChart'
import NumbersTable from './NumbersTable'
import { hourName, openHours, orderCount, rangeName, type Bar } from './format'

/** The peak hour plus its neighbours that are nearly as busy. */
function rushAround(bars: Bar[]) {
  const peak = bars.reduce((best, b, i) => (b.orders > bars[best].orders ? i : best), 0)
  const nearly = bars[peak].orders * 0.7
  let from = peak
  let to = peak
  while (from > 0 && bars[from - 1].orders >= nearly) from--
  while (to < bars.length - 1 && bars[to + 1].orders >= nearly) to++
  return bars.slice(from, to + 1)
}

export default function BusyHours({ summary }: { summary: SalesSummary }) {
  const days = summary.byDay.length
  const { bars, rush, highlight } = useMemo(() => {
    const bars = openHours(summary.byHour)
    const rush = rushAround(bars)
    return { bars, rush, highlight: rush.map((b) => b.key) }
  }, [summary])
  const inRush = rush.reduce((n, b) => n + b.orders, 0)
  const title = `Busiest from ${hourName(Number(rush[0].key))} to ${hourName((Number(rush.at(-1)!.key) + 1) % 24)}`
  const summaryLine = `${inRush} of ${orderCount(summary.current.orders)} came in then.`

  return (
    <section aria-labelledby="busy-hours" className="min-w-0 rounded-[28px] bg-surface p-4 sm:p-6">
      <h2 id="busy-hours" className="text-xl font-extrabold">{title}</h2>
      <p className="mb-4 mt-0.5 text-text-secondary">{summaryLine} Orders by hour, {rangeName(days)}.</p>
      <BarsChart bars={bars} measure="orders" highlight={highlight} label={`Orders by hour. ${title}. ${summaryLine}`} className="h-52" />
      <NumbersTable bars={bars} first="Hour" caption={`Orders by hour, ${rangeName(days)}`} />
    </section>
  )
}

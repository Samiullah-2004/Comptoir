import type { SalesSummary } from '../../types'
import { money, orderCount } from './format'

export default function Cancelled({ summary }: { summary: SalesSummary }) {
  const { cancelledCount: count, cancelledValue: value } = summary
  const share = Math.round((count / (count + summary.current.orders)) * 100)
  return (
    <section aria-labelledby="cancelled" className="rounded-[28px] bg-surface p-4 sm:p-6">
      <h2 id="cancelled" className="text-xl font-extrabold">{count === 0 ? 'No cancelled orders' : `${orderCount(count)} cancelled`}</h2>
      <p className="mt-0.5 text-text-secondary">
        {count === 0 ? 'Every order went through.' : `${share < 1 ? 'Less than 1' : share}% of all orders, worth ${money(value)}. Not counted in your sales.`}
      </p>
    </section>
  )
}

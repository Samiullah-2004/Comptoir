import { ChevronIcon } from '../icons'
import { money, type Bar } from './format'

/** Every value in a chart, for anyone who would rather read than look. */
export default function NumbersTable({ bars, first, caption }: { bars: Bar[]; first: string; caption: string }) {
  return (
    <details className="group mt-2">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-full pr-3 text-[15px] font-bold text-accent-fg [&::-webkit-details-marker]:hidden">
        <ChevronIcon className="h-4 w-4 transition-transform group-open:rotate-90" />Show as a table
      </summary>
      <div className="max-h-80 overflow-auto" tabIndex={0} role="region" aria-label={caption}>
        <table className="w-full text-[15px] tabular-nums">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-border text-text-secondary">
              <th scope="col" className="py-2 text-left font-semibold">{first}</th>
              <th scope="col" className="py-2 text-right font-semibold">Orders</th>
              <th scope="col" className="py-2 text-right font-semibold">Sales</th>
            </tr>
          </thead>
          <tbody>
            {bars.map((b) => (
              <tr key={b.key} className="border-b border-border last:border-0">
                <th scope="row" className="py-2 text-left font-medium">{b.name}</th>
                <td className="py-2 text-right">{b.orders}</td>
                <td className="py-2 text-right">{money(b.sales)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

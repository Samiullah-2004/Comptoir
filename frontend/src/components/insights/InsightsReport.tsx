import { useQuery } from '@apollo/client/react'
import { Link } from 'react-router-dom'
import { GET_SALES_SUMMARY } from '../../graphql/queries'
import { useSocketEvent } from '../../hooks/useSocket'
import type { SalesSummary } from '../../types'
import NumberTicker from '../motion/NumberTicker'
import { ErrorState, SlowLoadingHint } from '../StatusViews'
import BusyHours from './BusyHours'
import Cancelled from './Cancelled'
import Figure from './Figure'
import QuietDishes from './QuietDishes'
import SalesChart from './SalesChart'
import TopDishes from './TopDishes'
import { compare, comparePrep, money, orderCount, rangeName } from './format'

function Skeleton() {
  return (
    <div role="status" aria-label="Loading your sales" className="space-y-5">
      <SlowLoadingHint />
      <div className="skeleton h-[34rem] rounded-[28px] lg:h-[30rem]" />
      <div className="grid gap-5 lg:grid-cols-2"><div className="skeleton h-96 rounded-[28px]" /><div className="skeleton h-96 rounded-[28px]" /></div>
    </div>
  )
}

function NothingSold({ days, onRange }: { days: number; onRange: (days: number) => void }) {
  return (
    <div className="flex flex-col items-start justify-center lg:border-l lg:border-border lg:pl-10">
      <h2 className="text-xl font-extrabold">{days === 1 ? 'No orders yet today' : `No orders in ${rangeName(days)}`}</h2>
      <p className="mt-1 max-w-md text-text-secondary">Your best days, busy hours and top dishes appear here as soon as orders come in.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {days < 90 && <button type="button" onClick={() => onRange(days < 30 ? 30 : 90)} className="btn btn-primary">Show the last {days < 30 ? 30 : 90} days</button>}
        <Link to="/admin" className="btn btn-secondary">Go to orders</Link>
      </div>
    </div>
  )
}

export default function InsightsReport({ days, onRange }: { days: number; onRange: (days: number) => void }) {
  const { data, previousData, error, refetch } = useQuery<{ salesSummary: SalesSummary }>(GET_SALES_SUMMARY, { variables: { days }, fetchPolicy: 'cache-and-network' })
  useSocketEvent('newOrder', () => { refetch() })
  useSocketEvent('orderUpdated', () => { refetch() })

  if (error && !data) return <ErrorState error={error} title="Your sales didn’t load" onRetry={() => refetch()} />
  // While another period loads, the last one stays, dimmed. Its own length keeps the words true.
  const summary = data?.salesSummary ?? previousData?.salesSummary
  if (!summary) return <Skeleton />

  const { current, previous } = summary
  const length = summary.byDay.length
  const quiet = current.orders === 0
  // Saying "nothing to compare with" once, under Sales, is enough.
  const comparable = previous.orders > 0

  return (
    <div aria-busy={!data} className={`space-y-5 transition-opacity duration-200 ${data ? '' : 'opacity-50'}`}>
      <p className="sr-only" role="status">{data ? `${rangeName(length)}: ${money(current.sales)} from ${orderCount(current.orders)}` : 'Loading'}</p>

      <div className="rounded-[28px] bg-surface p-4 sm:p-6 lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-x-10">
        <dl className="grid grid-cols-2 gap-x-5 gap-y-6 max-lg:mb-7 max-lg:border-b max-lg:border-border max-lg:pb-7 sm:grid-cols-3 lg:grid-cols-1 lg:content-start lg:gap-y-5">
          <div className="col-span-full"><Figure large label="Sales" value={<NumberTicker value={current.sales} format={money} />} comparison={compare(current.sales, previous.sales, length, money)} /></div>
          <div className="lg:border-t lg:border-border lg:pt-5"><Figure label="Orders" value={<NumberTicker value={current.orders} format={(n) => n.toLocaleString('en-PK')} />} comparison={comparable ? compare(current.orders, previous.orders, length, orderCount) : undefined} /></div>
          <div className="lg:border-t lg:border-border lg:pt-5"><Figure label="Average order" value={quiet ? 'None' : <NumberTicker value={current.averageOrder} format={money} />} comparison={comparable && !quiet ? compare(current.averageOrder, previous.averageOrder, length, money) : undefined} /></div>
          <div className="max-sm:col-span-full lg:border-t lg:border-border lg:pt-5"><Figure label="Average preparation time" value={current.averagePrepMinutes === null ? 'Not known' : `${Math.round(current.averagePrepMinutes)} min`} comparison={comparable && !quiet ? comparePrep(current.averagePrepMinutes, previous.averagePrepMinutes, length) : undefined} /></div>
        </dl>
        {quiet ? <NothingSold days={length} onRange={onRange} /> : <SalesChart summary={summary} />}
      </div>

      {quiet
        ? summary.cancelledCount > 0 && <Cancelled summary={summary} />
        : (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <TopDishes summary={summary} />
            <div className="min-w-0 space-y-5">
              {/* For a single day the chart above is already by hour. */}
              {length > 1 && <BusyHours summary={summary} />}
              <QuietDishes key={length} summary={summary} />
              <Cancelled summary={summary} />
            </div>
          </div>
        )}
    </div>
  )
}

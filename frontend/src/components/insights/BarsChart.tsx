import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { axisNumber, money, orderCount, type Bar as BarData } from './format'
import { useReducedMotion } from '../../lib/motion'

// One hue: the bars the heading talks about at full strength, the rest at half.
const STRONG = 'var(--color-accent)'
const SOFT = 'color-mix(in srgb, var(--color-accent) 55%, var(--color-surface))'

interface Props {
  bars: BarData[]
  measure: 'sales' | 'orders'
  /** Keys of the bars the heading is about. */
  highlight: string[]
  /** Read out in place of the picture. */
  label: string
  className?: string
}

export default function BarsChart({ bars, measure, highlight, label, className = 'h-64' }: Props) {
  const reduced = useReducedMotion()
  // Bars grow once, when the chart first appears. After that they simply are what they are.
  const [drawn, setDrawn] = useState(false)
  const max = Math.max(...bars.map((b) => b[measure]))
  const data = useMemo(() => bars.map((b) => ({ ...b, fill: highlight.includes(b.key) ? STRONG : SOFT })), [bars, highlight])

  return (
    <div className={`[&_g]:outline-none [&_.recharts-surface]:rounded-xl [&_.recharts-surface:focus-visible]:outline-3 [&_.recharts-surface:focus-visible]:outline-accent-fg ${className}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap={2} aria-label={`${label} Use the arrow keys to read each bar.`}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" />
          <XAxis
            dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--color-border)' }} interval="equidistantPreserveStart" minTickGap={14}
            tick={{ fill: 'var(--color-text-secondary)', fontSize: 13 }} tickMargin={8} height={32}
          />
          <YAxis
            width={42} tickLine={false} axisLine={false} allowDecimals={false} tickCount={5}
            tick={{ fill: 'var(--color-text-secondary)', fontSize: 13 }} tickFormatter={(n: number) => axisNumber(n, max)}
          />
          <Tooltip
            cursor={{ fill: 'var(--color-raised)', opacity: 0.7 }} isAnimationActive={!reduced} animationDuration={150}
            content={({ active, payload }) => {
              const bar = payload?.[0]?.payload as BarData | undefined
              if (!active || !bar) return null
              const [first, second] = measure === 'sales' ? [money(bar.sales), orderCount(bar.orders)] : [orderCount(bar.orders), money(bar.sales)]
              return (
                <div className="rounded-[14px] bg-text px-3.5 py-2.5 text-bg">
                  <p className="text-lg font-extrabold leading-tight">{first}</p>
                  <p className="text-sm font-semibold">{second}</p>
                  <p className="text-sm">{bar.name}</p>
                </div>
              )
            }}
          />
          <Bar dataKey={measure} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={!reduced && !drawn} animationDuration={450} animationEasing="ease-out" onAnimationEnd={() => setDrawn(true)} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

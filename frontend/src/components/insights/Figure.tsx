import type { ReactNode } from 'react'
import type { Comparison } from './format'

function Trend({ direction, good }: Pick<Comparison, 'direction' | 'good'>) {
  if (!direction) return null
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${good ? 'text-success' : 'text-tomato'}`}>
      {direction === 'up' ? <path d="M12 20V5M5.500 11.500L12 5l6.500 6.500" /> : <path d="M12 4v15M5.500 12.500L12 19l6.500-6.500" />}
    </svg>
  )
}

/** One number and what it means next to the same stretch of time before. */
export default function Figure({ label, value, comparison, large }: { label: string; value: ReactNode; comparison?: Comparison; large?: boolean }) {
  return (
    <div>
      <dt className="font-semibold text-text-secondary">{label}</dt>
      <dd>
        <span className={`block font-extrabold tracking-tight ${large ? 'text-[2.75rem] leading-[1.1] sm:text-[3.5rem]' : 'text-[1.75rem] leading-tight'}`}>{value}</span>
        {comparison && <span className="mt-1.5 flex items-start gap-1.5 text-[15px] leading-snug"><Trend {...comparison} /><span className="text-balance">{comparison.text}</span></span>}
      </dd>
    </div>
  )
}

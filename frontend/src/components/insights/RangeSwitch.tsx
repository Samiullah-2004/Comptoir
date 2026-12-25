import { motion } from 'framer-motion'
import { SPRING } from '../../lib/motion'
import { RANGES } from './format'

export default function RangeSwitch({ days, onChange }: { days: number; onChange: (days: number) => void }) {
  return (
    <div role="group" aria-label="Period to show" className="flex rounded-full bg-raised p-1 max-sm:w-full">
      {RANGES.map((r) => {
        const on = r.days === days
        return (
          <button
            key={r.days} type="button" aria-pressed={on} onClick={() => onChange(r.days)}
            className={`relative h-11 flex-1 whitespace-nowrap rounded-full px-2 text-[15px] font-bold transition-colors sm:px-5 ${on ? 'text-on-accent' : 'hover:bg-border'}`}
          >
            {on && <motion.span layoutId="insights-range" className="absolute inset-0 rounded-full bg-accent" transition={SPRING} />}
            <span className="relative">{r.label}</span>
          </button>
        )
      })}
    </div>
  )
}

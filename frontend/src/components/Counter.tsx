import { MAX_QUANTITY_PER_ITEM } from '../lib/pricing'
import NumberTicker from './motion/NumberTicker'
import { MinusIcon, PlusIcon } from './icons'

interface CounterProps {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  /** What is being counted, for screen readers. */
  label: string
  className?: string
}

const STEP = 'icon-btn hover:bg-border! disabled:opacity-35 [&>svg]:transition-transform [&>svg]:duration-200 active:enabled:[&>svg]:scale-[0.65]'

/** Quantity stepper. Both buttons are 44px targets. */
export default function Counter({ value, onChange, min = 1, max = MAX_QUANTITY_PER_ITEM, label, className = '' }: CounterProps) {
  return (
    <div role="group" aria-label={`Quantity of ${label}`} className={`inline-flex items-center rounded-full bg-raised text-text ${className}`}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={value === 1 && min === 0 ? `Remove ${label}` : 'One less'} className={STEP}>
        <MinusIcon className="h-4 w-4" />
      </button>
      <span aria-live="polite" className="flex h-11 min-w-7 items-center justify-center text-[15px] font-bold"><NumberTicker value={value} /></span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="One more" className={STEP}>
        <PlusIcon className="h-4 w-4" />
      </button>
    </div>
  )
}

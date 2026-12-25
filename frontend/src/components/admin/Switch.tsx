import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { SPRING } from '../../lib/motion'

interface Props {
  checked: boolean
  onChange: (checked: boolean) => void
  /** What is being switched, for screen readers. */
  label: string
  disabled?: boolean
  className?: string
  /** Visible words, laid out around the track by `className`. */
  children?: ReactNode
}

export default function Switch({ checked, onChange, label, disabled, className = '', children }: Props) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={`inline-flex min-h-11 items-center gap-2 rounded-[14px] ${className}`}
    >
      {children}
      <span aria-hidden className={`flex h-8 w-14 shrink-0 items-center rounded-full border-2 p-0.5 transition-colors duration-200 ${checked ? 'justify-end border-success bg-success' : 'border-text-secondary bg-transparent'}`}>
        <motion.span layout="position" layoutDependency={checked} transition={SPRING} className={`h-6 w-6 rounded-full ${checked ? 'bg-bg' : 'bg-text-secondary'}`} />
      </span>
    </button>
  )
}

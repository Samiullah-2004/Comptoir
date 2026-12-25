import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { SPRING, SPRING_POP } from '../../lib/motion'

interface Props {
  name: string
  value: string
  checked: boolean
  onSelect: () => void
  icon: ReactNode
  title: string
  children: ReactNode
}

/** A radio button the size of a decision. Arrow keys move between cards that share a name. */
export default function ChoiceCard({ name, value, checked, onSelect, icon, title, children }: Props) {
  return (
    <label className={`relative flex cursor-pointer flex-col gap-3 rounded-[20px] border-[1.5px] p-4 transition-[background-color,border-color,transform] duration-200 active:scale-[0.975] has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent-fg sm:flex-row sm:items-center sm:gap-4 sm:p-5 ${checked ? 'border-transparent bg-surface' : 'border-border hover:border-accent-fg'}`}>
      <input type="radio" name={name} value={value} checked={checked} onChange={onSelect} className="sr-only" />
      {checked && (
        <motion.span aria-hidden layoutId={`choice-${name}`} transition={SPRING} className="absolute -inset-[1.5px] rounded-[20px] border-[2.5px] border-accent-fg" />
      )}
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-colors ${checked ? 'bg-accent text-on-accent' : 'bg-raised'}`}>
        <motion.span initial={false} animate={checked ? { x: [-14, 0], rotate: [-10, 0], scale: 1.08 } : { x: 0, rotate: 0, scale: 1 }} transition={SPRING_POP}>{icon}</motion.span>
      </span>
      <span className="min-w-0">
        <span className="block text-lg font-bold leading-tight">{title}</span>
        <span className="mt-1 block text-[15px] leading-snug text-text-secondary">{children}</span>
      </span>
    </label>
  )
}

import { useState, type ReactNode, type Ref } from 'react'
import { motion } from 'framer-motion'
import { SPRING_POP } from '../../lib/motion'
import FieldError from '../motion/FieldError'
import { AlertIcon, CheckIcon } from '../icons'

interface FieldProps {
  id: string
  label: string
  type?: 'text' | 'email' | 'password'
  value: string
  onChange: (value: string) => void
  autoComplete: string
  error?: ReactNode
  /** A rule to meet, ticked off as soon as it is met. */
  rule?: { text: string; met: boolean }
  maxLength?: number
  ref?: Ref<HTMLInputElement>
}

export function Field({ id, label, type = 'text', value, onChange, autoComplete, error, rule, maxLength, ref }: FieldProps) {
  const [reveal, setReveal] = useState(false)
  const isPassword = type === 'password'
  const describedBy = [error && `${id}-error`, rule && `${id}-rule`].filter(Boolean).join(' ')
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-bold">{label}</label>
      <div className="relative">
        <input
          ref={ref} id={id} name={id} type={isPassword && reveal ? 'text' : type} value={value}
          onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} maxLength={maxLength} required
          autoCapitalize={type === 'text' ? 'words' : 'none'} spellCheck={false}
          aria-invalid={!!error} aria-describedby={describedBy || undefined}
          className={`input-field ${isPassword ? 'pr-20!' : ''}`}
        />
        {isPassword && (
          <button
            type="button" onClick={() => setReveal((v) => !v)} aria-label={reveal ? 'Hide password' : 'Show password'} aria-controls={id}
            className="absolute right-0.5 top-0.5 flex h-11 min-w-16 items-center justify-center rounded-[12px] px-3 text-[15px] font-bold text-accent-fg hover:bg-raised"
          >
            {reveal ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
      {rule && !error && (
        <p id={`${id}-rule`} className={`mt-1.5 flex items-center gap-1.5 text-[15px] ${rule.met ? 'font-semibold text-success' : 'text-text-secondary'}`}>
          {rule.met && <motion.span initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={SPRING_POP}><CheckIcon className="h-[18px] w-[18px]" /></motion.span>}{rule.text}
        </p>
      )}
    </div>
  )
}

/** What the server said, for anything that is not about one field. */
export function FormError({ message }: { message: string }) {
  return (
    <div role="alert">
      {message && (
        <motion.p key={message} initial={{ opacity: 0 }} animate={{ opacity: 1, x: [0, -7, 6, -4, 2, 0] }} transition={{ duration: 0.4 }} className="flex items-start gap-2.5 rounded-[14px] bg-raised px-4 py-3 font-semibold">
          <AlertIcon className="mt-0.5 text-tomato" /><span>{message}</span>
        </motion.p>
      )}
    </div>
  )
}

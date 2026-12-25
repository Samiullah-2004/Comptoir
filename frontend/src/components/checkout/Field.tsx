import type { ReactNode } from 'react'
import FieldError from '../motion/FieldError'

interface FieldProps {
  id: string
  label: string
  optional?: boolean
  hint?: string
  error?: string
  className?: string
  /** Spread these onto the control so its label, hint and error belong to it. */
  children: (control: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode
}

export default function Field({ id, label, optional, hint, error, className = '', children }: FieldProps) {
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ')
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-bold">
        {label}{optional && <span className="font-medium text-text-secondary"> (optional)</span>}
      </label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': describedBy || undefined })}
      <div aria-live="polite">
        {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
      </div>
      {hint && !error && <p id={`${id}-hint`} className="mt-1.5 text-[15px] text-text-secondary">{hint}</p>}
    </div>
  )
}

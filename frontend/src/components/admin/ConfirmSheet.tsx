import type { ReactNode } from 'react'
import Sheet from '../Sheet'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** The safe way out. Gets the strong button, so a rushed tap does no harm. */
  keepLabel: string
  confirmLabel?: string
  onConfirm?: () => void
  busy?: boolean
}

/** Asks before anything that is hard to take back. */
export default function ConfirmSheet({ open, onClose, title, children, keepLabel, confirmLabel, onConfirm, busy }: Props) {
  return (
    <Sheet
      open={open} onClose={onClose} title={title} side="center"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          {confirmLabel && (
            <button type="button" onClick={onConfirm} disabled={busy} className="btn btn-secondary flex-1 border-tomato! bg-transparent! text-tomato!">{confirmLabel}</button>
          )}
          <button type="button" onClick={onClose} className="btn btn-primary flex-1">{keepLabel}</button>
        </div>
      }
    >
      <div className="space-y-3 px-5 pb-6 text-[17px] leading-relaxed sm:px-6">{children}</div>
    </Sheet>
  )
}

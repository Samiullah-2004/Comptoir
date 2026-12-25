import { useRef, type KeyboardEvent } from 'react'
import { motion } from 'framer-motion'
import { SPRING } from '../../../lib/motion'
import { Count } from './BoardColumn'
import { COLUMNS, type BoardStatus } from './flow'

interface Props {
  active: BoardStatus
  counts: Record<BoardStatus, number>
  onChange: (status: BoardStatus) => void
}

/** Phones show one column at a time. */
export default function ColumnTabs({ active, counts, onChange }: Props) {
  const tabs = useRef(new Map<BoardStatus, HTMLButtonElement>())

  function onKeyDown(e: KeyboardEvent) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    const now = COLUMNS.findIndex((c) => c.status === active)
    const { status } = COLUMNS[(now + step + COLUMNS.length) % COLUMNS.length]
    onChange(status)
    tabs.current.get(status)?.focus()
  }

  return (
    <div className="sticky top-16 z-20 -mx-4 bg-bg px-4 pb-3 pt-1">
      <div role="tablist" aria-label="Orders by stage" onKeyDown={onKeyDown} className="flex rounded-full bg-raised p-1">
        {COLUMNS.map(({ status, title }) => {
          const on = status === active
          return (
            <button
              key={status} ref={(el) => { if (el) tabs.current.set(status, el); else tabs.current.delete(status) }}
              type="button" role="tab" id={`tab-${status}`} aria-selected={on} aria-controls="board-panel" tabIndex={on ? 0 : -1} onClick={() => onChange(status)}
              className="relative flex h-12 min-w-0 flex-auto items-center justify-center gap-1.5 rounded-full px-2 text-[15px] font-bold"
            >
              {on && <motion.span layoutId="board-tab" className="absolute inset-0 rounded-full border-[1.5px] border-accent-fg bg-surface" transition={SPRING} />}
              <span className="relative">{title}</span>
              <span className="relative scale-90"><Count value={counts[status]} strong={status === 'PENDING'} /></span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

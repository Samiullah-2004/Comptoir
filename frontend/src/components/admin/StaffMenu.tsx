import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useThemeReveal } from '../motion/useThemeReveal'
import MenuToggleIcon from '../motion/MenuToggleIcon'
import Switch from './Switch'

/** On phones the header has room for one button, so the theme and logging out share it. */
export default function StaffMenu({ onLogout }: { onLogout: () => void }) {
  const { theme, toggle } = useThemeReveal()
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    function onPointer(e: PointerEvent) {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={wrap} className="relative md:hidden">
      <button ref={button} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="staff-menu" aria-label="More options" className="icon-btn">
        <MenuToggleIcon open={open} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id="staff-menu" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }} transition={{ duration: 0.2 }}
            className="absolute right-0 top-full mt-2 w-60 rounded-[20px] border border-border bg-surface p-2 shadow-2xl"
          >
            <Switch checked={theme === 'dark'} onChange={() => toggle(button.current)} label="Dark mode" className="w-full justify-between px-4 py-2 font-semibold hover:bg-raised">Dark mode</Switch>
            <button type="button" onClick={onLogout} className="flex h-12 w-full items-center rounded-[14px] px-4 text-left font-semibold text-accent-fg hover:bg-raised">Log out</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

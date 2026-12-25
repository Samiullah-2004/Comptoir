import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertIcon, CheckIcon, XIcon } from '../components/icons'
import { SPRING, SPRING_POP } from '../lib/motion'
import { useTopSheet } from '../lib/openSheets'

interface ToastOptions {
  tone?: 'success' | 'error' | 'info'
  action?: { label: string; onClick: () => void }
  /** Milliseconds. Errors stay until dismissed unless you set this. */
  duration?: number
}

interface ToastState extends ToastOptions { id: number; message: string }

interface ToastContextType {
  toast: (message: string, options?: ToastOptions) => void
  dismiss: () => void
}

const ToastContext = createContext<ToastContextType | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<ToastState | null>(null)
  const layer = useRef<HTMLDivElement>(null)
  const nextId = useRef(0)
  const sheet = useTopSheet()

  const dismiss = useCallback(() => setCurrent(null), [])
  const toast = useCallback((message: string, options: ToastOptions = {}) => {
    setCurrent({ id: ++nextId.current, message, ...options })
  }, [])

  useEffect(() => {
    const el = layer.current
    if (!current || !el?.showPopover) return
    // Re-entering the top layer lifts the toast above whatever opened since.
    if (el.matches(':popover-open')) el.hidePopover()
    el.showPopover()
  }, [current, sheet])

  useEffect(() => {
    if (!current) return
    const duration = current.duration ?? (current.tone === 'error' ? 0 : current.action ? 6000 : 2600)
    if (!duration) return
    const t = setTimeout(() => setCurrent(null), duration)
    return () => clearTimeout(t)
  }, [current])

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss])
  const tone = current?.tone ?? 'success'

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(<div
        ref={layer} popover="manual"
        // Above the cart bar on phones. Over a sheet it goes to the top, clear of the sheet's own buttons.
        className={`pointer-events-none fixed inset-x-0 m-0 flex w-full justify-center overflow-visible bg-transparent px-4 md:top-auto md:bottom-8 [&:not(:popover-open)]:hidden ${sheet ? 'top-[calc(0.5rem+env(safe-area-inset-top))] bottom-auto' : 'top-auto bottom-[calc(5.75rem+env(safe-area-inset-bottom))]'}`}
      >
        <AnimatePresence mode="wait">
          {current && (
            <motion.div
              key={current.id} role={tone === 'error' ? 'alert' : 'status'}
              initial={{ opacity: 0, y: 24, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, transition: { duration: 0.12 } }} transition={SPRING}
              drag="x" dragSnapToOrigin dragElastic={0.6} onDragEnd={(_, { offset, velocity }) => { if (Math.abs(offset.x) > 90 || Math.abs(velocity.x) > 500) dismiss() }}
              className="pointer-events-auto flex max-w-full touch-pan-y items-center gap-3 rounded-full bg-text py-1 pl-3 pr-1 text-[15px] font-semibold text-bg shadow-2xl"
            >
              <motion.span initial={{ scale: 0.4, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...SPRING_POP, delay: 0.08 }} className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white ${tone === 'error' ? 'bg-[#B23A17]' : tone === 'info' ? 'bg-[#74505A]' : 'bg-[#2C6A45]'}`}>
                {tone === 'success' ? <CheckIcon className="h-4 w-4" /> : <AlertIcon className="h-5 w-5" />}
              </motion.span>
              <span className="line-clamp-2 min-w-0 py-1.5">{current.message}</span>
              {current.action && (
                <button
                  type="button" onClick={() => { current.action?.onClick(); dismiss() }}
                  className="h-11 shrink-0 rounded-full bg-bg px-4 text-sm font-bold text-text"
                >
                  {current.action.label}
                </button>
              )}
              <button type="button" onClick={dismiss} aria-label="Dismiss" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
                <XIcon className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>, sheet ?? document.body)}
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}

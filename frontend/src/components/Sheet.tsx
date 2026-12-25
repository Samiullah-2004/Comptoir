import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { AnimatePresence, motion, useDragControls, useIsPresent, useMotionValue, useTransform, type PanInfo } from 'framer-motion'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { SPRING } from '../lib/motion'
import { lockScroll, pushSheet, reopenSheet } from '../lib/openSheets'
import { usePullDown } from './motion/usePullDown'
import { XIcon } from './icons'

interface SheetProps {
  open: boolean
  onClose: () => void
  /** Accessible name; also shown as the heading unless hideTitle is set. */
  title: string
  hideTitle?: boolean
  /** Where it opens from 640px up. On phones it is always a bottom sheet. */
  side?: 'right' | 'center'
  /** Desktop max width, e.g. 'sm:max-w-md'. */
  width?: string
  /** Stays visible under the scrolling content. */
  footer?: ReactNode
  children: ReactNode
}

/**
 * The one dialog in the app. Native <dialog> gives us the focus trap, Escape,
 * focus return and a layer above everything else.
 */
export default function Sheet(props: SheetProps) {
  return <AnimatePresence>{props.open && <SheetBody key="sheet" {...props} />}</AnimatePresence>
}

function SheetBody({ onClose, title, hideTitle, side = 'right', width = 'sm:max-w-md', footer, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const drag = useDragControls()
  const phone = !useMediaQuery('(min-width: 640px)')
  const present = useIsPresent()
  const scroller = useRef<HTMLDivElement>(null)
  const onContentDown = usePullDown(scroller, drag, phone)
  // '100%' on its way in and out, pixels while a finger holds it.
  const y = useMotionValue<number | string>(phone ? '100%' : 0)
  // The page lights up again as the sheet is pulled away.
  const shade = useTransform(y, (at) => 1 - Math.min(1, Math.max(0, typeof at === 'string' ? parseFloat(at) / 100 : at / (window.innerHeight * 0.8))))

  useLayoutEffect(() => {
    const el = dialog.current
    if (!el) return
    const unlock = lockScroll()
    el.showModal()
    return () => {
      el.close()
      unlock()
    }
  }, [])

  useLayoutEffect(() => {
    if (present && dialog.current) return pushSheet(dialog.current)
  }, [present])

  // After a few presses of Escape the browser closes the dialog without asking.
  // The owner may still refuse (unsaved changes), so put it back and ask properly.
  function onForcedClose() {
    const el = dialog.current
    if (!el || el.open || !present) return
    reopenSheet(el)
    onClose()
  }

  function onDragEnd(_: unknown, { offset, velocity }: PanInfo) {
    if (offset.y > 140 || velocity.y > 600) onClose()
  }

  const hidden = phone ? { y: '100%' } : side === 'right' ? { x: '100%' } : { opacity: 0, y: 32, scale: 0.97 }
  const shown = phone ? { y: 0 } : side === 'right' ? { x: 0 } : { opacity: 1, y: 0, scale: 1 }
  const place = phone
    ? 'inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[28px]'
    : side === 'right'
      ? `inset-y-0 right-0 w-full ${width} rounded-l-[28px]`
      : `inset-0 m-auto h-fit max-h-[min(90dvh,820px)] w-[calc(100%-3rem)] ${width} rounded-[28px]`

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose() }} onClose={onForcedClose}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent p-0 backdrop:bg-transparent"
    >
      <motion.div
        className="absolute inset-0 bg-black/65" onClick={onClose}
        {...(phone ? { style: { opacity: shade } } : { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.2 } })}
      />
      <motion.div
        className={`absolute flex flex-col overflow-hidden bg-surface text-text shadow-2xl ${place}`}
        initial={hidden} animate={shown} exit={hidden} transition={SPRING} style={phone ? { y } : undefined}
        drag={phone ? 'y' : false} dragListener={false} dragControls={drag}
        dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 1 }} onDragEnd={onDragEnd}
      >
        {phone && (
          <div className="group absolute inset-x-0 top-0 z-20 flex h-6 cursor-grab touch-none justify-center pt-2.5" onPointerDown={(e) => drag.start(e)}>
            <span className={`h-1.5 w-11 rounded-full transition-transform duration-200 group-active:scale-x-125 ${hideTitle ? 'bg-white/60' : 'bg-text/30'}`} />
          </div>
        )}
        {hideTitle ? (
          <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-20 icon-btn bg-black/50 text-white hover:bg-black/70!">
            <XIcon />
          </button>
        ) : (
          <header onPointerDown={(e) => { if (phone) drag.start(e) }} className="flex shrink-0 items-center justify-between gap-3 px-5 pb-3 pt-6 max-sm:touch-none sm:px-6 sm:pt-5">
            <h2 className="text-xl font-bold">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="icon-btn -mr-2"><XIcon /></button>
          </header>
        )}
        <div ref={scroller} onPointerDown={onContentDown} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && (
          <footer className="shrink-0 border-t border-border bg-surface px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 sm:px-6">{footer}</footer>
        )}
      </motion.div>
    </dialog>
  )
}

import { useRef } from 'react'
import { motion, useInView } from 'framer-motion'
import { EASE, SPRING_POP, useReducedMotion } from '../../lib/motion'
import { statusLabel, type Order } from '../../types'
import { CheckIcon } from '../icons'
import { formatWhen, stageOf, STEPS, stepTime } from './orderStatus'

export default function StatusSteps({ order }: { order: Order }) {
  const stage = stageOf(order)
  const list = useRef<HTMLOListElement>(null)
  const inView = useInView(list)
  const live = !useReducedMotion() && inView
  return (
    <ol ref={list} className="grid grid-cols-4">
      {STEPS.map((step, i) => {
        const reached = i < stage
        const current = i === stage - 1 && step !== 'COMPLETED'
        const next = i === stage && stage > 0
        const time = reached ? stepTime(order, step) : null
        return (
          <li key={step} aria-current={i === stage - 1 ? 'step' : undefined} className="relative flex flex-col items-center px-1 text-center lg:items-start lg:pl-0 lg:pr-3 lg:text-left">
            {i > 0 && (
              <span aria-hidden className="absolute right-[calc(50%+20px)] top-[15px] h-0.5 w-[calc(100%-40px)] overflow-hidden rounded-full bg-cream/25 lg:left-[calc(-100%+40px)] lg:right-auto lg:w-[calc(100%-48px)]">
                <motion.span className="absolute inset-0 origin-left bg-mustard" initial={false} animate={{ scaleX: reached ? 1 : 0 }} transition={{ duration: 0.6, ease: EASE }} />
                {/* Something is going on between here and the next step. */}
                {next && live && (
                  <motion.span
                    className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-mustard" initial={{ x: '-100%' }} animate={{ x: '200%' }}
                    transition={{ duration: 1.5, ease: 'easeInOut', repeat: Infinity, repeatDelay: 0.7 }}
                  />
                )}
              </span>
            )}
            <span aria-hidden className="relative h-8 w-8">
              {current && live && (
                <motion.span
                  className="absolute inset-0 rounded-full border-2 border-mustard" initial={{ scale: 1, opacity: 0.7 }} animate={{ scale: 1.75, opacity: 0 }}
                  transition={{ duration: 1.6, ease: 'easeOut', repeat: Infinity, repeatDelay: 0.6 }}
                />
              )}
              {/* A step lands with a bounce when it is reached while you watch. */}
              <motion.span
                key={`${reached}-${current}`} initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={SPRING_POP}
                className={`absolute inset-0 flex items-center justify-center rounded-full ${current ? 'border-[3px] border-mustard' : reached ? 'bg-mustard text-[#2A0812]' : 'border-2 border-cream/35'}`}
              >
                {current ? <span className="h-2.5 w-2.5 rounded-full bg-mustard" /> : reached && <CheckIcon className="h-5 w-5" strokeWidth={3} />}
              </motion.span>
            </span>
            <span className={`mt-2 text-sm leading-tight sm:text-base lg:text-sm xl:text-base ${reached ? 'font-bold' : 'text-cream/85'}`}>
              {statusLabel(step, order.fulfilment)}
              <span className="sr-only">{reached ? (current ? ', now' : ', done') : ', not yet'}</span>
            </span>
            {time && <time dateTime={time} className="mt-0.5 text-[13px] tabular-nums text-cream/85 sm:text-[15px]">{formatWhen(time)}</time>}
          </li>
        )
      })}
    </ol>
  )
}

import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { EASE } from '../../lib/motion'
import type { Order } from '../../types'
import RisingTitle from '../motion/RisingTitle'
import PizzaDial from './PizzaDial'
import StatusSteps from './StatusSteps'
import { dialPizza, isFinished, stageOf } from './orderStatus'

interface Props {
  order: Order
  title: string
  detail: string
  connected: boolean
  /** Play the arrival, because the order was placed a moment ago. */
  justPlaced: boolean
  /** We are waiting for an answer about the payment. */
  waiting: boolean
  children?: ReactNode
}

/** Burgundy in both themes, like the hero it came from. */
export default function StatusStage({ order, title, detail, connected, justPlaced, waiting, children }: Props) {
  const { image, stage } = dialPizza(order)
  const cancelled = order.status === 'CANCELLED'
  return (
    <section aria-label="Order status" className="overflow-hidden rounded-b-[32px] text-cream" style={{ backgroundColor: stage }}>
      <div className="mx-auto grid max-w-[1200px] items-center gap-x-16 gap-y-7 px-4 pb-9 pt-5 sm:px-8 lg:min-h-[min(760px,calc(100svh-120px))] lg:grid-cols-[minmax(0,1fr)_min(46%,560px)] lg:content-center lg:gap-y-10 lg:py-12">
        <div className={cancelled ? 'lg:row-span-2' : 'lg:self-end'}>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 lg:justify-start">
            <p className="text-2xl font-extrabold tabular-nums sm:text-3xl">Order {order.orderNumber}</p>
            {!isFinished(order) && (
              <p role="status" className="inline-flex items-center gap-2 text-[15px] font-semibold text-cream/90">
                <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${connected ? 'bg-[#8CC79A]' : 'border-2 border-cream/60'}`} />
                {connected ? 'Updates live' : 'Reconnecting'}
              </p>
            )}
          </div>
          <div aria-live="polite" aria-atomic className="mt-4 lg:mt-7">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.2 }}>
                <RisingTitle text={title} className="font-display text-[2.6rem] leading-[1.06] text-balance sm:text-6xl lg:text-7xl lg:leading-[1.02]" />
                {detail && <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.18, ease: EASE }} className="mt-3 max-w-[34rem] text-lg leading-snug text-pretty lg:mt-5 lg:text-xl">{detail}</motion.p>}
              </motion.div>
            </AnimatePresence>
          </div>
          {children}
        </div>
        <div className="mx-auto w-[min(76vw,340px)] lg:row-span-2 lg:w-full">
          <PizzaDial image={image} stage={stageOf(order)} from={justPlaced ? 0 : undefined} cancelled={cancelled} waiting={waiting} />
        </div>
        {!cancelled && <div className="lg:self-start"><StatusSteps order={order} /></div>}
      </div>
    </section>
  )
}

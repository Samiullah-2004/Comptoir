import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useInView } from 'framer-motion'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import type { Order } from '../../types'
import CardBoundary from '../lanyard/CardBoundary'
import { drawPass, type CardArt } from '../lanyard/cardArt'
import { LanyardSim } from '../lanyard/sim'
import { viewHeight } from '../lanyard/view'
import { useReducedMotion } from '../../lib/motion'

// 3D is a download of its own, so it only loads when someone gets this far.
const LanyardScene = lazy(() => import('../lanyard/LanyardScene'))

const CAMERA = 15

function StaticPass({ art, order }: { art: CardArt; order: Order }) {
  const src = useMemo(() => art.front.toDataURL('image/webp', 0.9), [art])
  return (
    <div className="relative w-[min(56vw,228px)] rotate-[-4deg]">
      <span aria-hidden className="absolute bottom-[calc(100%-14px)] left-1/2 h-[600px] w-4 -translate-x-1/2 bg-mustard" />
      <span aria-hidden className="absolute -top-3 left-1/2 z-10 h-7 w-9 -translate-x-1/2 rounded-md bg-[#C9B8A8]" />
      <img
        src={src} width={716} height={1000} className="relative aspect-[716/1000] w-full rounded-[18px] shadow-[0_30px_50px_-20px_rgba(0,0,0,0.7)]"
        alt={`Order pass. Order ${order.orderNumber}${order.contactName ? `, ${order.contactName}` : ''}, ${order.fulfilment === 'PICKUP' ? 'pickup' : 'delivery'}.`}
      />
    </div>
  )
}

/** The hanging card. Grab it, drag it, let go. A vertical swipe still scrolls the page. */
function SwingingPass({ art, onReady, onSlow }: { art: CardArt; onReady: () => void; onSlow: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [sim] = useState(() => new LanyardSim({ x: 0, y: 3.5, length: 2.9, still: true }))

  useEffect(() => {
    const place = () => {
      const { clientWidth: w, clientHeight: h } = box.current!
      // Beside the words when there is room for both.
      sim.anchorAt(w >= 1000 ? -(w * 0.26) / (h / viewHeight(CAMERA)) : 0)
    }
    place()
    const watch = new ResizeObserver(place)
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [sim])

  return (
    <div ref={box} className="absolute inset-0 [&_canvas]:touch-pan-y">
      <LanyardScene interactive art={art} sim={sim} distance={CAMERA} onReady={() => { sim.nudge(3, 5); onReady() }} onSlow={onSlow} onError={onSlow} />
    </div>
  )
}

export default function OrderPass({ order }: { order: Order }) {
  const section = useRef<HTMLElement>(null)
  // Leaving the area takes the 3D scene down again: it draws every frame while it exists.
  const near = useInView(section, { margin: '200px 0px' })
  const wide = useMediaQuery('(min-width: 1024px)')
  const reduced = useReducedMotion()
  const [asked, setAsked] = useState(false)
  const [art, setArt] = useState<CardArt | null>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const shown = wide || reduced || asked
  const live = shown && near && !reduced && !failed

  useEffect(() => {
    if (!shown || !near || art) return
    let current = true
    drawPass(order).then((drawn) => { if (current) setArt(drawn) })
    return () => { current = false }
  }, [shown, near, art, order])

  if (!live && ready) setReady(false)

  return (
    <section ref={section} aria-labelledby="order-pass" className="mx-auto max-w-[1440px] sm:px-8">
      <div className="relative flex flex-col-reverse overflow-hidden bg-stage text-cream sm:rounded-[32px] lg:h-[600px]">
        <div className={`relative z-10 px-6 pb-12 text-center lg:pointer-events-none lg:absolute lg:inset-y-0 lg:left-[52%] lg:flex lg:w-[36%] lg:flex-col lg:justify-center lg:p-0 lg:text-left ${shown ? 'pt-2' : 'pt-12'}`}>
          <h2 id="order-pass" className="text-3xl font-extrabold leading-tight text-balance lg:text-5xl">Your pass for order {order.orderNumber}</h2>
          <p className="mx-auto mt-3 max-w-sm text-lg text-cream/90 lg:mx-0">
            {order.fulfilment === 'PICKUP' ? 'Show it at the counter when you collect.' : 'If you call us, this is the number to read out.'}
            {live && ' Give it a pull.'}
          </p>
          {!shown && <button type="button" onClick={() => setAsked(true)} className="btn mt-6 bg-mustard text-lg text-[#2A0812] hover:bg-[#F6C658]">Show my order pass</button>}
        </div>
        {shown && (
          <div className="relative h-[480px] lg:absolute lg:inset-0 lg:h-auto">
            {art && (
              <motion.div initial={false} animate={{ opacity: live && ready ? 0 : 1 }} transition={{ duration: 0.4 }} className="absolute inset-0 flex items-center justify-center pt-8 lg:right-[52%]">
                <StaticPass art={art} order={order} />
              </motion.div>
            )}
            {art && live && (
              <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: ready ? 1 : 0 }} transition={{ duration: 0.4 }} className="absolute inset-0">
                <CardBoundary onError={() => setFailed(true)}>
                  <Suspense fallback={null}><SwingingPass art={art} onReady={() => setReady(true)} onSlow={() => setFailed(true)} /></Suspense>
                </CardBoundary>
              </motion.div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

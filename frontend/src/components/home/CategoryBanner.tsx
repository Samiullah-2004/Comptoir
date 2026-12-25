import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { foodImage, wideImage } from '../../lib/image'
import { EASE, useReducedMotion } from '../../lib/motion'
import Iris from './Iris'
import { useReveal } from './useReveal'

/** The food is always at the right end of these photos. */
const FOOD_X = 0.76

/** A wide photo that opens a category. It opens once as you reach it, then drifts a little slower than the page. */
export default function CategoryBanner({ name, image, line, headingId }: { name: string; image: string; line: string; headingId: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const wide = useMediaQuery('(min-width: 640px)')
  const { waiting, size } = useReveal(frame)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['-5%', '5%'])
  // Phones have the least power to spare while scrolling, and on a small photo the drift hardly shows.
  const drifts = wide && !reduced
  const settle = (duration: number, delay = 0) => ({ duration: waiting ? 0 : duration, delay: waiting ? 0 : delay, ease: EASE })

  const photo = (
    <motion.div className="h-full w-full" initial={false} animate={{ scale: waiting ? 1.3 : 1 }} transition={settle(1.8)}>
      <motion.div style={{ y: drifts ? y : '0%', scale: drifts ? 1.1 : 1 }} className={`relative ml-auto h-full w-fit origin-right sm:w-full ${drifts ? 'will-change-transform' : ''}`}>
        <img src={wide ? wideImage(image, 1600) : foodImage(image, 900)} alt="" loading="lazy" decoding="async" className="h-full w-auto max-w-none object-cover object-right sm:w-full" />
        <div className="absolute inset-y-0 left-0 w-[15%] bg-gradient-to-r from-(--color-slate) to-transparent sm:hidden" />
      </motion.div>
    </motion.div>
  )

  return (
    <div ref={ref} className="relative isolate mb-7 flex h-[24.5rem] items-end overflow-hidden rounded-[28px] bg-(--color-slate) text-cream sm:h-80 lg:h-[420px]">
      {/* On phones the food sits above the words, never behind them. */}
      <div ref={frame} className="absolute inset-x-0 top-0 -z-10 h-[17rem] overflow-hidden [container-type:size] sm:h-full">
        {size
          ? <Iris open={!waiting} from={{ x: size.width * FOOD_X, y: size.height / 2, radius: size.height * 0.1, reach: Math.hypot(size.width * FOOD_X, size.height / 2) }}>{photo}</Iris>
          : photo}
        <div className="absolute inset-0 bg-gradient-to-t from-(--color-slate) to-transparent to-10% sm:bg-gradient-to-r sm:to-45%" />
      </div>
      <div className="p-5 sm:p-10">
        <h2 id={headingId} className="font-display text-[2.5rem] leading-[0.95] sm:max-w-[9ch] sm:text-7xl lg:text-8xl">
          <span className="-m-[0.12em] block overflow-hidden p-[0.12em] pb-[0.2em]">
            <motion.span className="block" initial={false} animate={{ y: waiting ? '120%' : '0%' }} transition={settle(1, 0.25)}>{name}</motion.span>
          </span>
        </h2>
        <motion.p
          initial={false} animate={waiting ? { opacity: 0, y: 14 } : { opacity: 1, y: 0 }} transition={settle(0.8, 0.45)}
          className="mt-2 text-[15px] font-medium text-cream/90 sm:mt-4 sm:max-w-sm sm:text-xl"
        >
          {line}
        </motion.p>
      </div>
    </div>
  )
}

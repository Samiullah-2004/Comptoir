import { motion } from 'framer-motion'
import { discFor, optimizedImage } from '../../lib/image'
import { EASE, useReducedMotion } from '../../lib/motion'
import { useSpin } from '../motion/useSpin'

// The missing slice points up and to the right.
const FROM = 22
const TO = 67
const MID = (((FROM + TO) / 2 - 90) * Math.PI) / 180

const point = (deg: number) => {
  const rad = ((deg - 90) * Math.PI) / 180
  return `${(50 + 75 * Math.cos(rad)).toFixed(2)}% ${(50 + 75 * Math.sin(rad)).toFixed(2)}%`
}
const slice = `polygon(50% 50%, ${point(FROM)}, ${point((FROM + TO) / 2)}, ${point(TO)})`
const rest = `polygon(50% 50%, ${[TO, TO + 60, TO + 120, TO + 180, TO + 240, TO + 290, FROM + 360].map(point).join(', ')})`

/** A pizza someone has already started. The slice slides out once and is gone. The rest can be spun. */
export default function BittenPizza({ image, className = '' }: { image: string; className?: string }) {
  const reduced = useReducedMotion()
  const { turn, handlers } = useSpin()
  const disc = discFor(image)
  if (!disc) return null
  const photo = (
    <div className="absolute inset-0 overflow-hidden rounded-full">
      <img src={optimizedImage(image, 800)!} alt="" draggable={false} className="absolute max-w-none" style={{ ...disc, aspectRatio: '1' }} />
    </div>
  )
  return (
    <motion.div
      role="img" aria-label="A pizza with one slice missing" {...handlers} style={{ rotate: turn }}
      className={`relative aspect-square cursor-grab touch-pan-y select-none rounded-full active:cursor-grabbing ${className}`}
    >
      <div className="absolute inset-0" style={{ clipPath: rest }}>{photo}</div>
      {!reduced && (
        <motion.div
          className="absolute inset-0"
          initial={{ x: '0%', y: '0%', opacity: 1 }}
          animate={{ x: `${Math.cos(MID) * 34}%`, y: `${Math.sin(MID) * 34}%`, opacity: [1, 1, 0] }}
          transition={{ duration: 1.1, delay: 1, ease: EASE, opacity: { duration: 0.9, delay: 1, times: [0, 0.55, 1] } }}
        >
          <div className="absolute inset-0" style={{ clipPath: slice }}>{photo}</div>
        </motion.div>
      )}
    </motion.div>
  )
}

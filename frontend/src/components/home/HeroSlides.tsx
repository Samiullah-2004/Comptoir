import { useState, type CSSProperties } from 'react'
import { AnimatePresence, motion, type MotionValue } from 'framer-motion'
import { signatureDishes, type SignatureDish } from '../../config/brand'
import { FOOD_CROP } from '../../lib/image'
import { EASE, useReducedMotion } from '../../lib/motion'
import { stagePhoto } from './heroStage'
import Iris, { type Opening } from './Iris'

export interface Shown {
  /** Goes up with every change, so the newest photo is always on top. */
  id: number
  index: number
  from: Opening
}

/**
 * Sizes and places the photo so the food, not the photo, fits the plate. The plate is
 * a size container: cqw and cqh are its width and height.
 */
function place({ food: [x0, y0, x1, y1], round, quiet, field = 'var(--color-slate)' }: SignatureDish, side: boolean): CSSProperties {
  const kept = side ? 1 : FOOD_CROP
  const [left, right, calm] = [x0, x1, quiet ?? 0].map((x) => (x - (1 - kept)) / kept)
  const shape = (16 / 9) * kept
  const centred = `calc(50cqw - var(--h) * ${(((left + right) / 2) * shape).toFixed(4)})`
  // The photo ends in slate. Fade it out in the room around the food, never over it.
  const fade = (to: string, room: number, most: number) =>
    `linear-gradient(to ${to}, var(--field), transparent ${(Math.min(room * 0.92, most) * 100).toFixed(1)}%)`
  const words = quiet
    ? `linear-gradient(to right, var(--field), rgb(11 11 12 / 0.78) ${(calm * 80).toFixed(1)}%, transparent ${(calm * 100).toFixed(1)}%)`
    // Centred, with slate to spare on the right: keep as much on the left, like one pool of light.
    : !side && 1 - right > 0.05
      ? `linear-gradient(to right, var(--field) ${((left + right - 1) * 100).toFixed(1)}%, transparent ${(left * 98).toFixed(1)}%)`
      : fade('right', left, 0.4)
  const edges = [words, fade('left', 1 - right, 0.14), fade('bottom', y0, 0.16), fade('top', 1 - y1, 0.16)].join(', ')
  // Alone in the middle of a phone, the corners of the photo would show. Keep to the plate.
  const [halfWidth, halfHeight] = [(right - left) / 2, (y1 - y0) / 2]
  const rim = Math.min(108, 100 + ((1 - right) / halfWidth) * 100)
  const plate = `radial-gradient(${halfWidth * 100}% ${halfHeight * 100}% at ${(left + halfWidth) * 100}% ${(y0 + halfHeight) * 100}%, transparent 99%, var(--field) ${rim.toFixed(1)}%)`
  return {
    '--field': field,
    '--h': `min(${((side ? 90 : 94) / ((right - left) * shape)).toFixed(2)}cqw, ${(100 / (y1 - y0)).toFixed(2)}cqh, 880px)`,
    '--fade': round && !side ? plate : edges,
    height: 'var(--h)',
    width: `calc(var(--h) * ${shape.toFixed(4)})`,
    // Beside the words the photo runs to the edge of the screen, plus a little for the parallax.
    left: side ? `max(${centred}, calc(100cqw + 8px - var(--h) * ${shape.toFixed(4)}))` : centred,
    top: `calc(50cqh - var(--h) * ${((y0 + y1) / 2).toFixed(4)})`,
  } as CSSProperties
}

interface Props {
  shown: Shown
  side: boolean
  /** False while the opening card covers the page. */
  play: boolean
  /** Slow drift, for screens without a mouse. */
  moving: boolean
  /** The photo has arrived, or it never will. */
  onFood: (served: boolean) => void
  x: MotionValue<number>
  y: MotionValue<number>
}

/** The photos on the counter. A new one opens as a circle over the old one, which sinks back. */
export default function HeroSlides({ shown, ...rest }: Props) {
  return (
    <AnimatePresence>
      <Slide key={shown.id} shown={shown} {...rest} />
    </AnimatePresence>
  )
}

function Slide({ shown, side, play, moving, onFood, x, y }: Props) {
  const dish: SignatureDish = signatureDishes[shown.index]
  const reduced = useReducedMotion()
  const [loaded, setLoaded] = useState(false)
  // Opening onto an empty plate would be a black circle on black, so wait for the food.
  const open = play && loaded
  const arrive = (served: boolean) => { setLoaded(true); onFood(served) }
  return (
    <motion.div
      className="absolute inset-0 will-change-transform" style={{ zIndex: shown.id }}
      exit={reduced ? { opacity: 0, transition: { duration: 0.2 } } : { scale: 0.9, opacity: 0.4, transition: { duration: 0.95, ease: 'easeInOut' } }}
    >
      <Iris open={open} from={shown.from}>
        {/* Its own slate, far past the plate, so it covers the photo it replaces. */}
        <div className="absolute -inset-[100vmax] bg-(--color-slate)" style={{ backgroundColor: dish.field }} />
        <motion.div
          className="absolute inset-0 will-change-transform" initial={reduced ? false : { scale: 1.2 }} animate={{ scale: open || reduced ? 1 : 1.2 }}
          transition={{ duration: 1.7, ease: EASE }}
        >
          <motion.div className="absolute inset-0 will-change-transform" style={{ x, y }}>
            <div className={`absolute inset-0 pointer-coarse:animate-drift ${moving ? '' : '[animation-play-state:paused]'}`}>
              <div className="absolute" style={place(dish, side)}>
                <img
                  src={stagePhoto(dish, side)} alt="" draggable={false} fetchPriority="high" decoding="async"
                  onLoad={() => arrive(true)} onError={() => arrive(false)} className="h-full w-full max-w-none object-cover select-none"
                />
                <div className="absolute -inset-px" style={{ background: 'var(--fade)' }} />
              </div>
            </div>
          </motion.div>
        </motion.div>
      </Iris>
    </motion.div>
  )
}

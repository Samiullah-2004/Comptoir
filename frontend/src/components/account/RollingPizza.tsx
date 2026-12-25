import { useState } from 'react'
import { motion } from 'framer-motion'
import { discFor, optimizedImage } from '../../lib/image'
import { EASE, useReducedMotion } from '../../lib/motion'
import { useSpin } from '../motion/useSpin'

/** A whole pizza that rolls in from the left once, as soon as there is a photo to roll. Then it is a toy. */
export default function RollingPizza({ image, className = '' }: { image: string; className?: string }) {
  const [loaded, setLoaded] = useState(false)
  const reduced = useReducedMotion()
  const { turn, handlers } = useSpin()
  const disc = discFor(image)
  if (!disc) return null
  const place = { ...disc, aspectRatio: '1' }
  const ready = () => setLoaded(true)

  return (
    <motion.div
      aria-hidden {...handlers}
      className={`aspect-square cursor-grab touch-pan-y select-none overflow-hidden rounded-full active:cursor-grabbing ${className}`}
      initial={reduced ? { opacity: 0 } : { x: '-85%', rotate: -190 }}
      animate={loaded ? { x: '0%', rotate: 0, opacity: 1 } : undefined}
      transition={{ duration: reduced ? 0 : 1.5, ease: EASE }}
    >
      <motion.div className="absolute inset-0" style={{ rotate: turn }}>
        {/* The small copy is usually cached from the menu, so the roll can start before the sharp one lands. */}
        <img src={optimizedImage(image, 160)!} alt="" draggable={false} onLoad={ready} className="absolute max-w-none" style={place} />
        <img src={optimizedImage(image, 1200)!} alt="" draggable={false} fetchPriority="high" onLoad={ready} className="absolute max-w-none" style={place} />
      </motion.div>
    </motion.div>
  )
}

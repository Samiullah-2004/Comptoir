import type { Ref } from 'react'
import { motion, useTransform, type MotionValue } from 'framer-motion'
import { signatureDishes } from '../../config/brand'
import DishPhoto from '../DishPhoto'

const RING = 'absolute inset-0 rounded-full border-[3px] border-mustard'

/** Fills clockwise. Two half rings turning behind two half windows, so nothing repaints. */
function TimeRing({ progress }: { progress: MotionValue<number> }) {
  const first = useTransform(progress, (p) => Math.min(p, 0.5) * 360)
  const second = useTransform(progress, (p) => Math.max(p - 0.5, 0) * 360)
  return (
    <span aria-hidden className="absolute inset-0">
      <span className="absolute inset-0 rounded-full border-[3px] border-cream/25" />
      <span className="absolute inset-0 [clip-path:inset(0_0_0_50%)]">
        <motion.span className={`${RING} [clip-path:inset(0_50%_0_0)]`} style={{ rotate: first }} />
      </span>
      <span className="absolute inset-0 [clip-path:inset(0_50%_0_0)]">
        <motion.span className={`${RING} [clip-path:inset(0_0_0_50%)]`} style={{ rotate: second }} />
      </span>
    </span>
  )
}

interface Props {
  ref?: Ref<HTMLDivElement>
  picked: number
  progress: MotionValue<number>
  onPick: (index: number, thumb: HTMLElement) => void
  /** Someone is reaching for this one: a good moment to fetch its photo. */
  onReach: (index: number) => void
}

export default function HeroPicker({ ref, picked, progress, onPick, onReach }: Props) {
  return (
    <div ref={ref} role="group" aria-label="Choose a dish to look at" className="flex sm:gap-1">
      {signatureDishes.map((d, i) => {
        const on = i === picked
        return (
          <button
            key={d.name} type="button" aria-label={d.name} aria-current={on || undefined}
            onClick={(e) => onPick(i, e.currentTarget)} onPointerEnter={() => onReach(i)} onFocus={() => onReach(i)}
            className="group relative h-11 w-11 rounded-full xl:h-15 xl:w-15"
          >
            <span className={`absolute inset-0 transition-transform duration-500 ease-out-expo ${on ? '' : 'scale-[0.86] group-hover:scale-95 group-active:scale-90'}`}>
              {on && <TimeRing progress={progress} />}
              <span className={`absolute inset-[5px] transition-opacity duration-300 ${on ? '' : 'opacity-75 group-hover:opacity-100'}`}>
                <DishPhoto url={d.thumb} alt="" size={56} eager shape="disc" className="rounded-full" />
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

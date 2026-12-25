import { motion, type Variants } from 'framer-motion'
import { EASE } from '../../lib/motion'

const line: Variants = {
  hidden: { y: '115%' },
  show: (i: number) => ({ y: '0%', transition: { duration: 0.9, delay: i * 0.09, ease: EASE } }),
}

/** A headline whose lines rise from behind a mask. For the one big line of a section. */
export default function MaskedLines({ lines, className, play = true, as = 'h2' }: {
  lines: string[]
  className?: string
  play?: boolean
  as?: 'h1' | 'h2' | 'p'
}) {
  const Tag = motion[as]
  return (
    <Tag className={className} initial="hidden" animate={play ? 'show' : 'hidden'}>
      {lines.map((text, i) => (
        // The padding stops the mask from cutting descenders.
        <span key={text} className="block overflow-hidden pt-[0.08em] -mt-[0.08em] pb-[0.2em] -mb-[0.2em]">
          <motion.span custom={i} variants={line} className="block">{text}{' '}</motion.span>
        </span>
      ))}
    </Tag>
  )
}

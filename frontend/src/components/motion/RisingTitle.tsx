import { motion } from 'framer-motion'
import { EASE } from '../../lib/motion'

/** A display title whose words rise from behind their own line. For the one title of a page. */
export default function RisingTitle({ text, className, id }: { text: string; className?: string; id?: string }) {
  return (
    <h1 id={id} className={className}>
      {text.split(' ').map((word, i) => (
        // The clip reaches past the slanted letters at the sides, and below for descenders.
        <span key={`${word}-${i}`}>
          {i > 0 && ' '}
          <span className="-mb-[0.22em] inline-block pb-[0.22em] [clip-path:inset(-0.2em_-0.3em_0_-0.3em)]">
            <motion.span className="inline-block" initial={{ y: '125%', rotate: 6 }} animate={{ y: '0%', rotate: 0 }} transition={{ duration: 0.6, delay: i * 0.05, ease: EASE }}>{word}</motion.span>
          </span>
        </span>
      ))}
    </h1>
  )
}

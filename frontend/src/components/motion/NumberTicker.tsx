import { useState } from 'react'
import { AnimatePresence, motion, type Variants } from 'framer-motion'
import { SPRING } from '../../lib/motion'

const roll: Variants = {
  enter: (up: boolean) => ({ y: up ? '95%' : '-95%', opacity: 0 }),
  rest: { y: '0%', opacity: 1 },
  leave: (up: boolean) => ({ y: up ? '-95%' : '95%', opacity: 0 }),
}

function Digit({ digit, up }: { digit: string; up: boolean }) {
  return (
    <span className="relative inline-block [clip-path:inset(-0.08em_0)]">
      <AnimatePresence mode="popLayout" initial={false} custom={up}>
        <motion.span key={digit} custom={up} variants={roll} initial="enter" animate="rest" exit="leave" transition={SPRING} className="inline-block">{digit}</motion.span>
      </AnimatePresence>
    </span>
  )
}

/**
 * Every digit that changes rolls over like a till: up when the number grows, down when
 * it shrinks. Screen readers only get the final number.
 */
export default function NumberTicker({ value, format = String }: { value: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState({ value, up: true })
  if (shown.value !== value) setShown({ value, up: value > shown.value })
  const text = format(value)
  return (
    <>
      <span aria-hidden className="whitespace-pre tabular-nums">
        {/* Counted from the right, so the units stay the units when a digit is added in front. */}
        {[...text].map((char, i) => (/\d/.test(char) ? <Digit key={text.length - i} digit={char} up={shown.up} /> : char))}
      </span>
      <span className="sr-only">{text}</span>
    </>
  )
}

import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { brand } from '../config/brand'
import { CSS_EASE, prefersReducedMotion, setReducedMotion, SPRING_POP, useReducedMotion } from '../lib/motion'
import { ClockIcon, PhoneIcon, PinIcon } from './icons'

const BELOW = 'translateY(105%) rotate(8deg)'

/** The name rises letter by letter once the page has been read to its end. */
function BigName() {
  const word = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    const el = word.current
    if (!el || prefersReducedMotion()) return
    const letters = [...el.querySelectorAll<HTMLElement>('[data-letter]')]
    const hold = (transform: string) => letters.forEach((letter) => { letter.style.transform = transform })
    // Held below its line only from here on, so without this code the name simply stands there.
    // Not with paused animations: each would keep a layer of its own for as long as the page is open.
    hold(BELOW)
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      hold('')
      letters.forEach((letter, i) => letter.animate({ transform: [BELOW, 'none'] }, { duration: 750, delay: i * 45, easing: CSS_EASE, fill: 'backwards' }))
    }, { threshold: 0.35 })
    observer.observe(el)
    return () => {
      observer.disconnect()
      hold('')
    }
  }, [])

  return (
    <p ref={word} aria-hidden className="-mb-[0.14em] mt-6 select-none overflow-hidden whitespace-nowrap text-center font-display text-[18vw] leading-[1.15] text-stage">
      {[...brand.name].map((letter, i) => (
        <span key={i} data-letter className="inline-block">
          <motion.span className="inline-block" whileHover={{ y: '-7%', rotate: i % 2 ? 4 : -4 }} transition={SPRING_POP}>{letter}</motion.span>
        </span>
      ))}
    </p>
  )
}

export default function Footer() {
  const still = useReducedMotion()
  return (
    <footer className="mt-20 overflow-hidden bg-tile text-cream">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-4 pt-14 sm:px-8 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="max-w-md text-2xl font-bold leading-snug">{brand.headline}</p>
          <ul className="mt-6 space-y-1">
            <li><a href={brand.mapUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-3 hover:underline"><PinIcon className="text-mustard" />{brand.address}</a></li>
            <li><a href={brand.phone.href} className="inline-flex min-h-11 items-center gap-3 hover:underline"><PhoneIcon className="text-mustard" />{brand.phone.display}</a></li>
            <li className="flex min-h-11 items-center gap-3"><ClockIcon className="text-mustard" />{brand.hours}</li>
          </ul>
        </div>
        <nav aria-label="Footer" className="flex flex-col items-start md:items-end">
          {[['/', 'Menu'], ['/checkout', 'Checkout'], ['/orders', 'Track an order']].map(([to, label]) => (
            <Link key={to} to={to} className="inline-flex min-h-11 items-center text-lg font-semibold hover:underline">{label}</Link>
          ))}
        </nav>
      </div>
      <BigName />
      <div className="relative bg-[#2A0812]">
        <div className="mx-auto max-w-[1440px] px-4 pb-24 pt-4 text-sm text-cream/75 sm:px-8 md:pb-4">
          {brand.isDemo && 'Sample restaurant with sample contact details. '}
          Designed and built by <a href="https://github.com/Samiullah-2004/Comptoir" target="_blank" rel="noreferrer" className="relative whitespace-nowrap underline underline-offset-4 after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 hover:text-cream">Samiullah Akram</a>.
          <button type="button" onClick={() => setReducedMotion(!still)} className="mt-1 flex min-h-11 items-center underline underline-offset-4 hover:text-cream">
            {still ? 'Turn animations on' : 'Turn animations off'}
          </button>
        </div>
      </div>
    </footer>
  )
}

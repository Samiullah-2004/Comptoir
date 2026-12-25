import type { ReactNode } from 'react'
import { MotionConfig } from 'framer-motion'
import { useReducedMotion } from '../../lib/motion'

/** Makes framer-motion follow the site's own setting. */
export default function SiteMotion({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion={useReducedMotion() ? 'always' : 'never'}>{children}</MotionConfig>
}

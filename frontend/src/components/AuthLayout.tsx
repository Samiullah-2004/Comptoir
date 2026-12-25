import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { brand } from '../config/brand'
import RollingPizza from './account/RollingPizza'
import RisingTitle from './motion/RisingTitle'

interface Props {
  title: string
  intro: string
  image: string
  /** Where someone who does not want an account can carry on. Left out for staff. */
  guestExit?: { to: string; label: string }
  children: ReactNode
}

/** Login and register: one enormous pizza on one side, one short form on the other. */
export default function AuthLayout({ title, intro, image, guestExit, children }: Props) {
  return (
    <div className="min-h-svh bg-bg lg:grid lg:grid-cols-[1.15fr_1fr]">
      <div className="relative h-32 overflow-hidden bg-stage text-cream lg:sticky lg:top-0 lg:h-svh">
        <RollingPizza
          image={image}
          className="absolute -top-[88px] right-[-56px] w-[300px] shadow-[0_24px_60px_-10px_rgba(0,0,0,0.6)] sm:right-[8%] sm:-top-[130px] sm:w-[400px] lg:left-[-34%] lg:right-auto lg:top-1/2 lg:w-[min(116svh,124%)] lg:-translate-y-1/2"
        />
        <Link to="/" className="absolute left-4 top-4 flex items-center gap-2.5 rounded-full bg-bg py-1.5 pl-2 pr-4 text-text sm:left-8 lg:top-8">
          <img src={brand.logo} alt="" width={36} height={36} className="h-9 w-9 object-contain" />
          <span className="font-bold">Back to the menu</span>
        </Link>
      </div>

      <main className="mx-auto flex w-full max-w-[29rem] flex-col justify-center px-4 pb-10 pt-6 sm:px-6 sm:pt-10 lg:min-h-svh">
        <RisingTitle text={title} className="font-display text-[min(2.1rem,8.5vw)] leading-[1.1] sm:text-5xl" />
        <p className="mt-2 text-balance text-text-secondary sm:mt-3 sm:text-lg">{intro}</p>
        <div className="mt-5 sm:mt-8">{children}</div>
        {guestExit && (
          <p className="mt-5 flex flex-wrap items-center gap-x-2 border-t border-border pt-3 text-text-secondary sm:mt-8">
            You can order without an account.
            <Link to={guestExit.to} className="inline-flex min-h-11 items-center font-bold text-accent-fg underline-offset-4 hover:underline">{guestExit.label}</Link>
          </p>
        )}
      </main>
    </div>
  )
}

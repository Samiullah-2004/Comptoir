import { Link } from 'react-router-dom'
import BittenPizza from '../components/account/BittenPizza'
import Footer from '../components/Footer'
import Header from '../components/Header'
import RisingTitle from '../components/motion/RisingTitle'
import { heroDishes } from '../config/brand'
import { usePageTitle } from '../hooks/usePageTitle'

export default function NotFound() {
  usePageTitle('Page not found')
  return (
    <div className="bg-bg">
      <Header />
      <main className="mx-auto flex min-h-[calc(100svh-72px)] max-w-[1200px] flex-col items-center justify-center gap-8 px-4 py-8 sm:px-8 md:flex-row md:gap-10 lg:gap-16">
        <BittenPizza image={heroDishes[4].image} className="w-[min(72vw,38svh)] shrink-0 md:w-[min(40vw,62svh)] lg:w-[min(46vw,62svh)]" />
        <div className="max-w-md text-center md:text-left">
          <RisingTitle text="This page is missing" className="font-display text-[2.6rem] leading-[1.05] text-balance sm:text-6xl" />
          <p className="mt-4 text-balance text-lg text-text-secondary">The link may be old, or typed slightly wrong. The food is still here.</p>
          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center md:justify-start">
            <Link to="/" className="btn btn-primary text-lg">See the menu</Link>
            <Link to="/orders" className="btn btn-secondary">Find my order</Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}

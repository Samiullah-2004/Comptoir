import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { brand } from '../../config/brand'
import { PhoneIcon, ReceiptIcon, UserIcon } from '../icons'

function Way({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <li className="grid grid-cols-[3rem_1fr] items-center gap-x-4 gap-y-3 border-b border-border py-5 last:border-0 sm:grid-cols-[3rem_1fr_auto]">
      <span className="flex h-12 w-12 items-center justify-center self-start rounded-full bg-mustard text-[#2A0812]">{icon}</span>
      <div>
        <h3 className="text-lg font-bold">{title}</h3>
        <p className="text-text-secondary">{text}</p>
      </div>
      {action && <div className="max-sm:col-start-2">{action}</div>}
    </li>
  )
}

/** For guests: every way back to an order, starting with the quickest. */
export default function FindOrderHelp() {
  return (
    <ul>
      <Way
        icon={<ReceiptIcon />} title="Use your tracking link"
        text="It’s on the confirmation page you saw after ordering. Open that page again to follow your food."
      />
      <Way
        icon={<UserIcon />} title="Ordered with an account?" text="Log in to see all your orders."
        action={<Link to="/login?next=/orders" className="btn btn-primary">Log in</Link>}
      />
      <Way
        icon={<PhoneIcon />} title="Lost the link?" text="Call us with the phone number you ordered with and we’ll check."
        action={<a href={brand.phone.href} className="btn btn-secondary whitespace-nowrap">Call {brand.phone.display}</a>}
      />
    </ul>
  )
}

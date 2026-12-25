import type { PriceChange } from '../hooks/useCartCheck'
import Collapse from './motion/Collapse'
import { formatPKR } from '../lib/pricing'
import { AlertIcon } from './icons'

/** Nobody should find out about a new price from their bill. */
export default function PriceChanges({ changes, className = '' }: { changes: PriceChange[]; className?: string }) {
  return (
    <div role="status">
      <Collapse open={changes.length > 0}>
        <div className={`flex items-start gap-3 rounded-[20px] bg-raised p-4 ${className}`}>
          <AlertIcon className="mt-0.5 h-5 w-5 text-accent-fg" />
          <div>
            <p className="font-bold">{changes.length === 1 ? 'A price has changed since you added it' : 'Some prices have changed since you added them'}</p>
            <ul className="mt-1 text-text-secondary">
              {changes.map((c) => <li key={c.id}>{c.name} is now {formatPKR(c.to)}, it was {formatPKR(c.from)}.</li>)}
            </ul>
          </div>
        </div>
      </Collapse>
    </div>
  )
}

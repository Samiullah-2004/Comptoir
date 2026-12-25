import { useState, type ReactNode } from 'react'
import { BellIcon, BellOffIcon, CheckIcon, ClockIcon, ReceiptIcon, StoreIcon } from '../../icons'
import Collapse from '../../motion/Collapse'
import Sheet from '../../Sheet'
import { toggleOrderSound, useOrderSound } from './orderSound'
import RecentOrders from './RecentOrders'
import { useStoreControls, type StoreControls } from './useStoreControls'

const WAITS = [[20, 30], [30, 45], [45, 60], [60, 75], [75, 90]] as const
const MESSAGES = ['We are very busy right now. Please try again in half an hour.', 'We are closed for today. See you tomorrow.']
const MESSAGE_LIMIT = 200

const SOUND = {
  off: { icon: <BellOffIcon />, label: 'Turn on order sound', short: 'Sound off' },
  blocked: { icon: <BellOffIcon />, label: 'Tap to hear new orders', short: 'Tap for sound' },
  on: { icon: <BellIcon />, label: 'Sound on', short: 'Sound on', hint: 'Tap to turn off' },
}

interface ToolProps {
  icon: ReactNode
  label: string
  /** For the four narrow tiles on a phone. */
  short: string
  onClick: () => void
  urgent?: boolean
  /** Extra words for screen readers. */
  hint?: string
}

function Tool({ icon, label, short, onClick, urgent, hint }: ToolProps) {
  return (
    <button
      type="button" onClick={onClick}
      className={`flex h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-[16px] px-1 text-[13px] font-semibold leading-none transition-colors sm:h-12 sm:flex-row sm:gap-2 sm:rounded-full sm:px-4 sm:text-[15px] ${urgent ? 'bg-mustard text-[#2A0812]' : 'bg-raised hover:bg-border'}`}
    >
      {icon}
      <span className="truncate sm:hidden">{short}</span>
      <span className="hidden whitespace-nowrap sm:inline">{label}</span>
      {hint && <span className="sr-only">{hint}</span>}
    </button>
  )
}

export default function BoardControls() {
  const store = useStoreControls()
  const { settings, saving, save } = store
  const { acceptingOrders, etaMinMinutes: min, etaMaxMinutes: max } = settings
  const sound = useOrderSound()
  const [sheet, setSheet] = useState<'wait' | 'pause' | 'recent' | null>(null)
  const close = () => setSheet(null)

  return (
    <>
      <div className="grid w-full grid-cols-4 gap-2 sm:flex sm:w-auto sm:flex-wrap">
        <Tool {...SOUND[sound]} urgent={sound === 'blocked'} onClick={() => { void toggleOrderSound() }} />
        <Tool icon={<ClockIcon />} label={`${min} to ${max} min wait`} short={`${min}-${max} min`} onClick={() => setSheet('wait')} />
        <Tool icon={<ReceiptIcon />} label="Recent orders" short="Recent" onClick={() => setSheet('recent')} />
        {acceptingOrders
          ? <Tool icon={<StoreIcon />} label="Pause ordering" short="Pause" onClick={() => setSheet('pause')} />
          : <Tool icon={<StoreIcon />} label="Resume ordering" short="Resume" onClick={() => resumeOrdering(store)} />}
      </div>

      <Sheet open={sheet === 'wait'} onClose={close} title="How long is the wait?" side="center">
        <div className="px-5 pb-7 sm:px-6">
          <p className="mb-4 text-text-secondary">Customers see this on the menu, before they order.</p>
          <ul className="space-y-2">
            {WAITS.map(([from, to]) => {
              const on = from === min && to === max
              return (
                <li key={from}>
                  <button
                    type="button" aria-pressed={on} disabled={saving}
                    onClick={async () => {
                      if (on || await save({ etaMinMinutes: from, etaMaxMinutes: to }, `Customers now see ${from} to ${to} minutes`)) close()
                    }}
                    className={`flex h-15 w-full items-center justify-between rounded-[16px] px-5 text-lg font-bold transition-colors ${on ? 'bg-accent text-on-accent' : 'bg-raised hover:bg-border'}`}
                  >
                    {from} to {to} minutes{on && <CheckIcon className="h-6 w-6" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </Sheet>

      <PauseSheet open={sheet === 'pause'} onClose={close} store={store} />
      <RecentOrders open={sheet === 'recent'} onClose={close} />
    </>
  )
}

const resumeOrdering = ({ save }: StoreControls) => { void save({ acceptingOrders: true }, 'You are taking orders again') }

function PauseSheet({ open, onClose, store }: { open: boolean; onClose: () => void; store: StoreControls }) {
  const [message, setMessage] = useState('')

  async function pause() {
    if (await store.save({ acceptingOrders: false, closedMessage: message.trim() || null }, 'Ordering is paused')) {
      setMessage('')
      onClose()
    }
  }

  return (
    <Sheet
      open={open} onClose={onClose} title="Pause ordering?" side="center"
      footer={
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <button type="button" onClick={onClose} className="btn btn-secondary flex-1">Keep taking orders</button>
          <button type="button" onClick={pause} disabled={store.saving} className="btn btn-primary flex-1">{store.saving ? 'Pausing' : 'Pause ordering'}</button>
        </div>
      }
    >
      <div className="px-5 pb-6 sm:px-6">
        <p className="text-[17px] leading-relaxed">Customers can still look at the menu, but nobody can order until you resume. Orders already on the board stay here.</p>
        <label htmlFor="pause-message" className="mb-2 mt-5 block font-bold">What should customers read? <span className="font-medium text-text-secondary">Optional</span></label>
        <textarea
          id="pause-message" rows={2} maxLength={MESSAGE_LIMIT} value={message} onChange={(e) => setMessage(e.target.value)}
          placeholder="We are not taking orders right now." className="input-field resize-none"
        />
        <div className="mt-2.5 flex flex-col gap-2">
          {MESSAGES.map((m) => (
            <button key={m} type="button" aria-pressed={message === m} onClick={() => setMessage(message === m ? '' : m)} className={`min-h-11 rounded-[16px] border-[1.5px] px-4 py-2 text-left text-[15px] font-semibold transition-colors ${message === m ? 'border-accent bg-accent text-on-accent' : 'border-border hover:border-accent-fg'}`}>{m}</button>
          ))}
        </div>
      </div>
    </Sheet>
  )
}

/** Impossible to forget: stays on the board for as long as nobody can order. */
export function PausedBanner() {
  const store = useStoreControls()
  const { acceptingOrders, closedMessage } = store.settings
  return (
    <Collapse open={!acceptingOrders}>
      <div role="status" className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[20px] bg-mustard px-5 py-4 text-[#2A0812]">
        <div className="min-w-0 flex-1 basis-60">
          <p className="text-xl font-extrabold">Ordering is paused</p>
          <p className="font-medium [overflow-wrap:anywhere]">{closedMessage ? `Customers read: “${closedMessage}”` : 'Customers can look at the menu, but they cannot order.'}</p>
        </div>
        <button type="button" disabled={store.saving} onClick={() => resumeOrdering(store)} className="btn bg-[#2A0812] text-cream max-sm:w-full">Resume ordering</button>
      </div>
    </Collapse>
  )
}

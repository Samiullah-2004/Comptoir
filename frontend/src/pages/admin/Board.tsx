import { useCallback, useMemo, useRef, useState } from 'react'
import { LayoutGroup, PresenceContext } from 'framer-motion'
import AdminLayout from '../../components/admin/AdminLayout'
import BoardColumn from '../../components/admin/board/BoardColumn'
import BoardControls, { PausedBanner } from '../../components/admin/board/BoardControls'
import BoardSkeleton from '../../components/admin/board/BoardSkeleton'
import ColumnTabs from '../../components/admin/board/ColumnTabs'
import { COLUMNS, nextStatus, type BoardStatus } from '../../components/admin/board/flow'
import OrderSheet from '../../components/admin/board/OrderSheet'
import { useStaffOrders } from '../../components/admin/board/staffOrders'
import ToMakeStrip from '../../components/admin/board/ToMakeStrip'
import { useMoveOrder } from '../../components/admin/board/useBoardOrders'
import { useOpenOrder } from '../../components/admin/board/useOpenOrder'
import { useWakeLock } from '../../components/admin/board/useWakeLock'
import { staffError } from '../../components/admin/staffError'
import { ErrorState, SlowLoadingHint } from '../../components/StatusViews'
import { BellOffIcon } from '../../components/icons'
import { useAuth } from '../../context/AuthContext'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import type { Order } from '../../types'

const NO_ORDERS: Order[] = []
/** When a ticket leaves, the next one slides under the finger. A double tap must not start that too. */
const DOUBLE_TAP_MS = 600

export default function AdminBoard() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  // The layout turns everyone else away, so nothing here may run for them. The board keeps
  // its state to itself: re-rendering the sticky header while tickets move makes its tab jump.
  return (
    <AdminLayout title="Orders" actions={isAdmin && <BoardControls />}>
      {isAdmin && <Board />}
    </AdminLayout>
  )
}

function Board() {
  const { orders, waiting, awaitingPayment, loading, error, refresh, fresh, settle, ringing, stopRinging } = useStaffOrders()
  const { busy, move, moveBack } = useMoveOrder(refresh)
  const wide = useMediaQuery('(min-width: 768px)')
  const [tab, setTab] = useState<BoardStatus>('PENDING')
  const lastAdvance = useRef(-Infinity)
  useWakeLock()

  const all = orders ?? NO_ORDERS
  const [openOrder, setOpenId] = useOpenOrder(all, busy)
  const byStatus = useMemo(() => Object.fromEntries(
    COLUMNS.map(({ status }) => [status, all.filter((o) => o.status === status)]),
  ) as Record<BoardStatus, Order[]>, [all])
  usePageTitle(waiting.length === 0 ? 'Orders' : waiting.length === 1 ? '(1) New order' : `(${waiting.length}) New orders`)

  const advance = useCallback((order: Order) => {
    const to = nextStatus(order)
    const now = performance.now()
    if (!to || now - lastAdvance.current < DOUBLE_TAP_MS) return
    lastAdvance.current = now
    settle(order.id)
    void move(order, to)
    // The button that was pressed is gone, so the focus follows the ticket, or stays in the column.
    requestAnimationFrame(() => {
      const target = document.getElementById(`ticket-${order.id}`) ?? document.getElementById(`column-${order.status}`)
      target?.focus({ preventScroll: true })
    })
  }, [move, settle])

  const arrangement = COLUMNS.map((c) => byStatus[c.status].map((o) => o.id).join()).join('|')
  const shown = wide ? COLUMNS : COLUMNS.filter((c) => c.status === tab)
  const arrived = waiting.filter((o) => fresh.has(o.id)).map((o) => o.orderNumber)

  return (
    <>
      <PausedBanner />
      <p className="sr-only" aria-live="assertive">{arrived.length > 0 && `New order ${arrived.join(' and ')}`}</p>

      {!orders ? (
        error && !loading
          ? <ErrorState title="Orders didn’t load" error={new Error(staffError(error))} onRetry={refresh} />
          : <><SlowLoadingHint /><BoardSkeleton /></>
      ) : (
        <>
          {error && !loading && (
            <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-[20px] border-2 border-tomato px-5 py-3">
              <p className="min-w-0 flex-1 basis-60 font-bold">This list may be out of date. The last refresh failed.</p>
              <button type="button" onClick={refresh} className="btn btn-secondary">Refresh now</button>
            </div>
          )}
          <ToMakeStrip orders={all} />
          {awaitingPayment > 0 && (
            <p className="mb-3 px-1 text-text-secondary">
              {awaitingPayment === 1 ? '1 order is waiting for card payment. It appears here once paid.' : `${awaitingPayment} orders are waiting for card payment. They appear here once paid.`}
            </p>
          )}
          {!wide && <ColumnTabs active={tab} onChange={setTab} counts={{ PENDING: waiting.length, PREPARING: byStatus.PREPARING.length, READY: byStatus.READY.length }} />}
          {/* The first page after a load is told not to animate in. Tickets that arrive later still should. */}
          <PresenceContext value={null}>
            <LayoutGroup>
              <div {...(wide ? {} : { role: 'tabpanel', id: 'board-panel', 'aria-labelledby': `tab-${tab}` })} className="grid items-start gap-4 md:grid-cols-3 lg:gap-6">
                {shown.map((column) => (
                  <BoardColumn
                    key={column.status} column={column} orders={byStatus[column.status]} busy={busy} fresh={fresh} arrangement={arrangement} hideTitle={!wide}
                    action={column.status === 'PENDING' && ringing && (
                      <button type="button" onClick={stopRinging} className="flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-raised px-3.5 text-[15px] font-bold hover:bg-border"><BellOffIcon className="md:max-lg:hidden" />Stop ringing</button>
                    )}
                    onSettled={settle} onAdvance={advance} onMore={setOpenId}
                  />
                ))}
              </div>
            </LayoutGroup>
          </PresenceContext>
        </>
      )}

      <OrderSheet order={openOrder} onClose={() => setOpenId(null)} onMoveBack={moveBack} onCancel={(order) => move(order, 'CANCELLED')} />
    </>
  )
}

const KEY = 'comptoir-recent-orders'

export interface RecentOrder {
  token: string
  orderNumber: number | null
  /** Placed while logged in, so it goes when that person logs out. */
  account?: boolean
}

/** Orders placed on this device, newest first. Written by checkout; may be missing or malformed. */
export function readRecentOrders(): RecentOrder[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    if (!Array.isArray(parsed)) return []
    const seen = new Set<string>()
    return parsed.flatMap((raw: Partial<RecentOrder> | null) => {
      const token = raw?.token
      if (typeof token !== 'string' || !/^[\w-]{1,64}$/.test(token) || seen.has(token)) return []
      seen.add(token)
      return [{ token, orderNumber: Number.isInteger(raw?.orderNumber) ? raw!.orderNumber! : null, account: raw?.account === true }]
    }).slice(0, 10)
  } catch {
    return []
  }
}

function write(orders: RecentOrder[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(orders.slice(0, 10)))
  } catch {
    // Storage blocked: the tracking link itself still works.
  }
}

/** Lets a guest find the order again from this device. */
export function rememberRecentOrder(order: RecentOrder) {
  write([order, ...readRecentOrders().filter((o) => o.token !== order.token)])
}

export function forgetAccountOrders() {
  write(readRecentOrders().filter((o) => !o.account))
}

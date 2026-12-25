export interface MenuItem {
  id: string
  name: string
  price: number
  imageUrl: string | null
  available: boolean
  description: string | null
  spiceLevel: number
  vegetarian: boolean
  featured: boolean
}

export interface Category {
  id: string
  name: string
  sortOrder: number
  menuItems: MenuItem[]
}

export type OrderStatus = 'PENDING' | 'PREPARING' | 'READY' | 'COMPLETED' | 'CANCELLED'
export type PaymentStatus = 'UNPAID' | 'PAID'
export type PaymentMethod = 'CARD' | 'CASH'
export type Fulfilment = 'DELIVERY' | 'PICKUP'

export interface OrderLine {
  id: string
  quantity: number
  priceAtOrder: number
  note: string | null
  menuItem: { id: string; name: string; price: number; imageUrl: string | null; available: boolean }
}

export interface Order {
  id: string
  orderNumber: number
  trackingToken: string
  status: OrderStatus
  subtotal: number
  deliveryFee: number
  tax: number
  total: number
  paymentStatus: PaymentStatus
  paymentMethod: PaymentMethod
  paidAt: string | null
  placedAt: string | null
  fulfilment: Fulfilment
  contactName: string | null
  phone: string | null
  address: string | null
  area: string | null
  notes: string | null
  createdAt: string
  items: OrderLine[]
  statusHistory: { status: OrderStatus; changedAt: string }[]
}

export interface StoreSettings {
  acceptingOrders: boolean
  closedMessage: string | null
  etaMinMinutes: number
  etaMaxMinutes: number
  deliveryFee: number
  taxRate: number
  cardPaymentsEnabled: boolean
}

export interface SalesPeriod {
  sales: number
  orders: number
  averageOrder: number
  averagePrepMinutes: number | null
}

export interface SalesSummary {
  current: SalesPeriod
  previous: SalesPeriod
  byHour: { hour: number; sales: number; orders: number }[]
  byDay: { date: string; sales: number; orders: number }[]
  topDishes: { menuItemId: string; name: string; imageUrl: string | null; quantity: number; sales: number }[]
  unsoldDishes: { id: string; name: string; imageUrl: string | null }[]
  cancelledCount: number
  cancelledValue: number
}

/** Customer-facing step names. The wording depends on how the food gets to them. */
export function statusLabel(status: OrderStatus, fulfilment: Fulfilment = 'DELIVERY') {
  switch (status) {
    case 'PENDING': return 'Order received'
    case 'PREPARING': return 'Preparing'
    case 'READY': return fulfilment === 'PICKUP' ? 'Ready to collect' : 'On its way'
    case 'COMPLETED': return fulfilment === 'PICKUP' ? 'Collected' : 'Delivered'
    case 'CANCELLED': return 'Cancelled'
  }
}

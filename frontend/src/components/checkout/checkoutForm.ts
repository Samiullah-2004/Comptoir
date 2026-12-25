import { brand } from '../../config/brand'
import { FORM_KEY } from '../../lib/storageKeys'
import type { Fulfilment, PaymentMethod } from '../../types'

export interface CheckoutForm {
  fulfilment: Fulfilment
  name: string
  phone: string
  area: string
  address: string
  notes: string
  payment: PaymentMethod
}

/** Same limits as backend/src/utils/orderInput.js. */
export const LIMITS = { name: 80, phone: 20, address: 250, notes: 500 } as const

export type FieldName = 'name' | 'phone' | 'area' | 'address'
export type FieldErrors = Partial<Record<FieldName, string>>

const MOBILE = /^(?:\+92|0)3\d{9}$/

export function validate(form: CheckoutForm): FieldErrors {
  const errors: FieldErrors = {}
  if (!form.name.trim()) errors.name = 'Enter your name so we know whose order it is.'
  if (!form.phone.trim()) errors.phone = 'Enter your mobile number.'
  else if (!MOBILE.test(form.phone.replace(/[\s\-\u2010-\u2015]/g, ''))) {
    errors.phone = 'That number doesn’t look right. Use the form 0300 1234567 or +92 300 1234567.'
  }
  if (form.fulfilment === 'DELIVERY') {
    if (!form.area) errors.area = 'Choose the area we are delivering to.'
    if (!form.address.trim()) errors.address = 'Enter your house or flat number and street.'
  }
  return errors
}

const KEY = FORM_KEY

export function loadForm(accountName = ''): CheckoutForm {
  let saved: Partial<Record<keyof CheckoutForm, unknown>> = {}
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}
  } catch {
    // Blocked or damaged storage: start with an empty form.
  }
  const text = (key: keyof CheckoutForm) => (typeof saved[key] === 'string' ? saved[key] : '')
  const area = text('area')
  return {
    fulfilment: saved.fulfilment === 'PICKUP' ? 'PICKUP' : 'DELIVERY',
    name: text('name') || accountName,
    phone: text('phone'),
    area: (brand.deliveryAreas as readonly string[]).includes(area) ? area : '',
    address: text('address'),
    notes: text('notes'),
    payment: saved.payment === 'CARD' ? 'CARD' : 'CASH',
  }
}

export function saveForm(form: CheckoutForm) {
  try {
    localStorage.setItem(KEY, JSON.stringify(form))
  } catch {
    // Only a convenience for next time.
  }
}

/** Contact details are worth keeping for next time. A note belongs to one order. */
export function forgetNote() {
  saveForm({ ...loadForm(), notes: '' })
}

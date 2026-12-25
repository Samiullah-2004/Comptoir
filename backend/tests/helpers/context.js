import { createRequire } from 'node:module';
import { createFakePrisma } from './fakePrisma.js';
import { createFakeStripe } from './fakeStripe.js';

// Loaded with Node's own require, so a test gets the same module instances as the code
// under test. A plain import would give it a second copy.
const nodeRequire = createRequire(import.meta.url);
export const load = (path) => nodeRequire(`../../src/${path}`);

const stripeModule = load('utils/stripe.js');
const { resetRateLimits } = load('utils/rateLimit.js');
const { forgetAnswers } = load('services/payments.js');

export const ADMIN = { id: 'admin-1', name: 'Owner', email: 'owner@test', role: 'ADMIN' };
export const CUSTOMER = { id: 'user-1', name: 'Sami', email: 'sami@test', role: 'CUSTOMER' };

export const ZINGER = { id: 'item-1', name: 'Zinger Burger', price: 650, available: true, imageUrl: 'https://img.test/z', categoryId: 'cat-1' };
export const FRIES = { id: 'item-2', name: 'Fries', price: 350, available: true, imageUrl: null, categoryId: 'cat-1' };
export const SOLD_OUT = { id: 'item-3', name: 'Wings', price: 800, available: false, imageUrl: null, categoryId: 'cat-1' };

export function createFakeIo() {
  const sent = [];
  return {
    sent,
    emit: (event, payload) => sent.push({ room: '*', event, payload }),
    to: (room) => ({ emit: (event, payload) => sent.push({ room, event, payload }) }),
    named: (event) => sent.filter((message) => message.event === event),
  };
}

// A fresh restaurant for one test. `as` is the signed-in user's id, or null for a guest.
export function createContext({ as = null } = {}) {
  resetRateLimits();
  forgetAnswers();
  const stripe = createFakeStripe();
  stripeModule.getStripe = () => stripe;

  return {
    prisma: createFakePrisma({
      users: [{ ...ADMIN }, { ...CUSTOMER }],
      categories: [{ id: 'cat-1', name: 'Burgers', sortOrder: 1 }],
      menuItems: [ZINGER, FRIES, SOLD_OUT].map((dish) => ({ ...dish })),
    }),
    io: createFakeIo(),
    stripe,
    userId: as,
    ip: '203.0.113.7',
  };
}

// The same restaurant, seen by someone else.
export const viewAs = (context, userId) => ({ ...context, userId, viewerIsAdmin: undefined });

export function orderInput(overrides = {}) {
  return {
    items: [{ menuItemId: ZINGER.id, quantity: 2 }],
    fulfilment: 'DELIVERY',
    paymentMethod: 'CASH',
    contactName: 'Ayesha',
    phone: '0300 1234567',
    address: 'House 12, Street 4',
    area: 'Gulberg',
    ...overrides,
  };
}

const { Mutation } = load('graphql/resolvers');

export async function place(context, overrides = {}) {
  const { order, checkoutUrl } = await Mutation.placeOrder(null, { input: orderInput(overrides) }, context);
  return { order, checkoutUrl, token: order.trackingToken };
}

// Stripe stops answering, for one call or until the mocks are restored.
export function stripeDown(context, { once = false } = {}) {
  const { expire, retrieve } = context.stripe.checkout.sessions;
  for (const call of [expire, retrieve]) {
    call[once ? 'mockRejectedValueOnce' : 'mockRejectedValue'](new Error('timeout'));
  }
}

export const placeByCard = (context, overrides) => place(context, { paymentMethod: 'CARD', ...overrides });

// An order of the first release: no session was stored.
export function makeLegacy(context, order) {
  context.prisma.order.rows.find(({ id }) => id === order.id).stripeSessionId = null;
}

// The order as it is stored now.
export const stored = (context, order) => context.prisma.order.findUnique({ where: { id: order.id } });

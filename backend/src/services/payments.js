const stripeClient = require('../utils/stripe');
const realtime = require('../realtime');
const { userError } = require('../utils/errors');
const { assertAvailable } = require('../utils/orderInput');
const { paymentLimiter } = require('../utils/rateLimit');
const { getOrder, requireByToken, changeOrder } = require('./orderQueries');
const { assertAcceptingOrders } = require('./settings');

const AWAITING_CARD = { status: 'PENDING', paymentStatus: 'UNPAID', paymentMethod: 'CARD' };

function trackUrl(token, payment) {
  const site = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
  return `${site}/track/${token}?payment=${payment}`;
}

function toLineItems({ items, deliveryFee, tax }) {
  const line = (name, amount, quantity = 1, image = null) => ({
    price_data: {
      currency: 'pkr',
      product_data: { name, ...(image ? { images: [image] } : {}) },
      unit_amount: Math.round(amount * 100),
    },
    quantity,
  });

  return [
    ...items.map(({ menuItem, priceAtOrder, quantity }) =>
      line(menuItem.name, priceAtOrder, quantity, menuItem.imageUrl),
    ),
    ...(deliveryFee > 0 ? [line('Delivery fee', deliveryFee)] : []),
    ...(tax > 0 ? [line('Tax (5%)', tax)] : []),
  ];
}

function paymentError(err) {
  console.error('[stripe]', err.message);
  if (err.code === 'amount_too_small') {
    return userError(
      'This order is too small to pay by card. Please choose cash, or add another dish.',
      'PAYMENT_UNAVAILABLE',
    );
  }
  return userError(
    'Card payments are not responding right now. Please try again, or choose cash.',
    'PAYMENT_UNAVAILABLE',
  );
}

async function createSession(order) {
  try {
    return await stripeClient.getStripe().checkout.sessions.create({
      mode: 'payment',
      line_items: toLineItems(order),
      metadata: { orderId: order.id },
      success_url: trackUrl(order.trackingToken, 'success'),
      cancel_url: trackUrl(order.trackingToken, 'cancelled'),
    });
  } catch (err) {
    throw paymentError(err);
  }
}

// For when Stripe cannot tell whether an order is paid. Whatever the customer asked for
// has to wait then: guessing "not paid" could cost them their money.
function paymentUnknown(reason) {
  console.error('[stripe]', reason);
  return userError(
    'We could not check your card payment just now. Please try again in a minute.',
    'PAYMENT_UNAVAILABLE',
  );
}

function stillProcessing() {
  return userError('Your payment is still being processed. Please check again in a minute.');
}

// Null when Stripe does not know the session, for example after switching keys.
async function findSession(sessionId) {
  try {
    return await stripeClient.getStripe().checkout.sessions.retrieve(sessionId);
  } catch (err) {
    if (err.code === 'resource_missing') return null;
    throw paymentUnknown(err.message);
  }
}

const ANSWER_LIFETIME = 3000;
const recentAnswers = new Map();

// Shares one answer from Stripe between everyone asking about a session within a few
// seconds. Good enough to notice a payment, not to decide on closing a session.
function findSessionRecently(sessionId) {
  if (!recentAnswers.has(sessionId)) {
    recentAnswers.set(sessionId, findSession(sessionId));
    setTimeout(() => recentAnswers.delete(sessionId), ANSWER_LIFETIME).unref();
  }
  return recentAnswers.get(sessionId);
}

// Makes sure a session can no longer be paid. Returns the session when the customer
// already paid it, otherwise null. Throws when Stripe cannot say either way.
async function closeSession(sessionId) {
  if (!sessionId) return null;
  try {
    await stripeClient.getStripe().checkout.sessions.expire(sessionId);
    return null;
  } catch {
    // Stripe refuses to expire a session that is already paid or expired.
    const session = await findSession(sessionId);
    if (!session || session.status === 'expired') return null;
    if (session.payment_status === 'paid') return session;
    if (session.status === 'complete') throw stillProcessing();
    throw paymentUnknown(`Could not expire ${sessionId}`);
  }
}

// The only place a card order becomes PAID. The webhook and confirmPayment can both
// get here at the same moment: the database lets exactly one of them change UNPAID
// to PAID, and only that one alerts the kitchen.
async function markPaid({ prisma, io }, order, session) {
  if (session.payment_status !== 'paid' || session.metadata?.orderId !== order.id) {
    return order;
  }

  const now = new Date();
  const claimed = await prisma.$transaction(async (tx) => {
    const { id } = order;
    const paid = await tx.order.updateMany({
      where: { id, paymentStatus: 'UNPAID' },
      data: { paymentStatus: 'PAID', paymentMethod: 'CARD', paidAt: now, stripeSessionId: session.id },
    });
    if (paid.count === 0) return null;

    const revived = await tx.order.updateMany({
      where: { id, status: 'CANCELLED', supersededAt: { not: null } },
      data: { status: 'PENDING', supersededAt: null },
    });
    if (revived.count > 0) {
      await tx.orderStatusHistory.create({ data: { orderId: id, status: 'PENDING' } });
    }
    // Already set when the order went to the kitchen as cash first.
    const placed = await tx.order.updateMany({
      where: { id, placedAt: null },
      data: { placedAt: now },
    });
    return { placed: placed.count > 0 };
  });

  const fresh = await getOrder(prisma, order.id);
  if (!claimed) {
    if (fresh.stripeSessionId !== session.id) {
      console.warn(`[payments] Order #${fresh.orderNumber} was paid twice: refund ${session.id} in Stripe`);
    }
    return fresh;
  }

  if (claimed.placed && fresh.status === 'PENDING') {
    realtime.orderPlaced(io, fresh);
  } else {
    if (fresh.status === 'CANCELLED') {
      console.warn(`[payments] Order #${fresh.orderNumber} was paid after it was cancelled: refund it in Stripe`);
    }
    realtime.orderUpdated(io, fresh);
  }
  return fresh;
}

// Asks Stripe directly, so a payment is noticed even without a webhook. "Not paid
// yet" is a normal answer here, not an error.
async function confirmPayment(context, token) {
  const order = await requireByToken(context.prisma, token);
  if (order.paymentStatus === 'PAID' || !order.stripeSessionId) return order;

  try {
    paymentLimiter.take(context.ip);
  } catch {
    return order;
  }
  const session = await findSessionRecently(order.stripeSessionId).catch(() => null);
  return session ? markPaid(context, order, session) : order;
}

function isAwaitingCard(order) {
  return Object.entries(AWAITING_CARD).every(([field, value]) => order[field] === value);
}

function assertAwaitingCard(order) {
  if (!isAwaitingCard(order)) {
    throw userError('This order is no longer waiting for a card payment', 'CONFLICT');
  }
}

// The first release did not store the Stripe session, so for its orders nobody here can
// tell whether they were paid. Every card order since then has one.
function assertPaymentKnown(order) {
  if (order.paymentMethod === 'CARD' && !order.stripeSessionId) {
    throw userError(
      'This is an older order, so we cannot check its payment here. Please place a new one, or call us if you already paid.',
      'CONFLICT',
    );
  }
}

// Time has passed since the order was made, so ask again whether the kitchen can cook it.
async function assertCanCook(prisma, order) {
  await assertAcceptingOrders(prisma);
  order.items.forEach(({ menuItem }) => assertAvailable(menuItem));
}

async function retryPayment(context, token) {
  const { prisma } = context;
  const order = await requireByToken(prisma, token);
  assertAwaitingCard(order);
  assertPaymentKnown(order);
  paymentLimiter.take(context.ip);

  const session = await findSession(order.stripeSessionId);
  if (session?.payment_status === 'paid') {
    await markPaid(context, order, session);
    return { url: trackUrl(token, 'success') };
  }
  if (session?.status === 'complete') throw stillProcessing();
  await assertCanCook(prisma, order);
  if (session?.status === 'open') return { url: session.url };

  const next = await createSession(order);
  const saved = await changeOrder(
    prisma,
    order.id,
    { ...AWAITING_CARD, stripeSessionId: order.stripeSessionId },
    { stripeSessionId: next.id },
  );
  if (!saved) {
    // Pressed twice, or changed in another tab. Never leave a second payable session.
    await closeSession(next.id).catch(() => null);
    throw userError('This order just changed. Please refresh the page.', 'CONFLICT');
  }
  return { url: next.url };
}

async function switchToCash(context, token) {
  const { prisma, io } = context;
  const order = await requireByToken(prisma, token);
  assertAwaitingCard(order);
  assertPaymentKnown(order);
  paymentLimiter.take(context.ip);

  // This must succeed first, or the customer could be asked for cash for an order they
  // can still pay by card.
  const paidSession = await closeSession(order.stripeSessionId);
  if (paidSession) return markPaid(context, order, paidSession);

  await assertCanCook(prisma, order);
  const switched = await changeOrder(
    prisma,
    order.id,
    { ...AWAITING_CARD, stripeSessionId: order.stripeSessionId },
    { paymentMethod: 'CASH', stripeSessionId: null, placedAt: new Date() },
  );
  const fresh = await getOrder(prisma, order.id);
  if (switched) realtime.orderPlaced(io, fresh);
  return fresh;
}

module.exports = {
  AWAITING_CARD,
  isAwaitingCard,
  assertPaymentKnown,
  createSession,
  findSession,
  closeSession,
  markPaid,
  confirmPayment,
  retryPayment,
  switchToCash,
  forgetAnswers: () => recentAnswers.clear(),
};

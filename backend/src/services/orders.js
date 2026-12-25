const { randomUUID } = require('crypto');
const realtime = require('../realtime');
const payments = require('./payments');
const { cardPaymentsEnabled } = require('../utils/stripe');
const { userError } = require('../utils/errors');
const { assertAvailable, parseContact, parseLines } = require('../utils/orderInput');
const { MAX_QUANTITY_PER_ITEM, calculateTotals, roundMoney } = require('../utils/pricing');
const { orderLimiter, paymentLimiter } = require('../utils/rateLimit');
const { assertAcceptingOrders } = require('./settings');
const { isSameOrder, resolveEarlierOrder } = require('./earlierOrder');
const { parseClientKey, findByKey, mayReturn, answerAgain } = require('./clientKey');
const {
  ORDER_INCLUDE,
  getOrder,
  requireByToken,
  changeOrder,
  changeOrderIn,
} = require('./orderQueries');

// Counts every line of the dish, as each different note makes another one.
function assertQuantity({ id, name }, lines) {
  const quantity = lines
    .filter((line) => line.menuItemId === id)
    .reduce((sum, line) => sum + line.quantity, 0);
  if (quantity > MAX_QUANTITY_PER_ITEM) {
    throw userError(`You can order at most ${MAX_QUANTITY_PER_ITEM} of ${name}`);
  }
}

// Prices always come from the database, never from the browser.
async function priceLines(prisma, lines) {
  const ids = [...new Set(lines.map((line) => line.menuItemId))];
  const menuItems = await prisma.menuItem.findMany({ where: { id: { in: ids } } });
  if (menuItems.length !== ids.length) {
    throw userError('One or more menu items not found', 'NOT_FOUND');
  }

  const byId = new Map(menuItems.map((menuItem) => [menuItem.id, menuItem]));
  menuItems.forEach((menuItem) => assertQuantity(menuItem, lines));
  return lines.map((line) => {
    const menuItem = byId.get(line.menuItemId);
    assertAvailable(menuItem);
    return { ...line, menuItem, priceAtOrder: roundMoney(menuItem.price) };
  });
}

// Saves the order. When it replaces an earlier one, both changes happen together or not
// at all. Returns null when someone else changed the earlier order first.
function saveOrder(prisma, { items, ...order }, replaced) {
  return prisma.$transaction(async (tx) => {
    if (replaced) {
      const withdrawn = await changeOrderIn(
        tx,
        replaced.id,
        { ...payments.AWAITING_CARD, stripeSessionId: replaced.stripeSessionId },
        { status: 'CANCELLED', supersededAt: new Date() },
      );
      if (!withdrawn) return null;
    }

    return tx.order.create({
      data: {
        ...order,
        replacesId: replaced?.id ?? null,
        status: 'PENDING',
        items: {
          create: items.map(({ menuItemId, quantity, note, priceAtOrder }) => ({
            menuItemId,
            quantity,
            note,
            priceAtOrder,
          })),
        },
        statusHistory: { create: { status: 'PENDING' } },
      },
      include: ORDER_INCLUDE,
    });
  });
}

async function placeOrder(context, input) {
  const clientKey = parseClientKey(input.clientKey);
  const placed = await findByKey(context.prisma, clientKey);
  if (mayReturn(placed, context)) return answerAgain(context, placed);
  // A key can be used once, so an order that shares one with somebody else goes without.
  return placeNewOrder(context, input, placed ? null : clientKey);
}

async function placeNewOrder(context, input, clientKey) {
  const { prisma, io } = context;
  const contact = parseContact(input);
  const lines = parseLines(input.items);
  const { fulfilment, paymentMethod } = input;
  if (paymentMethod === 'CARD' && !cardPaymentsEnabled()) {
    throw userError('Card payments are not available. Please choose cash.', 'PAYMENT_UNAVAILABLE');
  }
  orderLimiter.take(context.ip);

  // Before anything can be refused: a payment that already went through has to reach the
  // kitchen, even if the shop closed or a dish sold out since.
  const request = { ...contact, fulfilment, lines };
  const { existing, checkoutUrl, unpaid } = await resolveEarlierOrder(context, input, request);
  if (existing) return { order: existing, checkoutUrl };

  await assertAcceptingOrders(prisma);
  const items = await priceLines(prisma, lines);

  // Fails when Stripe cannot say whether the earlier order was paid. The customer keeps
  // that order, and can try again.
  const paidSession = await payments.closeSession(unpaid?.stripeSessionId);
  if (paidSession) {
    const paid = await payments.markPaid(context, unpaid, paidSession);
    if (isSameOrder(paid, request)) return { order: paid, checkoutUrl: null };
  }
  const replaced = paidSession ? null : unpaid;

  // A token can outlive its account; such a customer simply orders as a guest.
  const user = context.userId
    ? await prisma.user.findUnique({ where: { id: context.userId }, select: { id: true } })
    : null;

  const subtotal = items.reduce((sum, item) => sum + item.priceAtOrder * item.quantity, 0);
  const order = {
    id: randomUUID(),
    trackingToken: randomUUID(),
    ...calculateTotals(subtotal, fulfilment),
    items,
  };

  // The Stripe session comes first: if Stripe fails there is no order to clean up.
  const session = paymentMethod === 'CARD' ? await payments.createSession(order) : null;
  const closeUnused = () => payments.closeSession(session?.id).catch(() => null);

  let created;
  try {
    created = await saveOrder(
      prisma,
      {
        ...order,
        ...contact,
        clientKey,
        userId: user?.id ?? null,
        fulfilment,
        paymentMethod,
        stripeSessionId: session?.id ?? null,
        placedAt: session ? null : new Date(),
      },
      replaced,
    );
  } catch (err) {
    // P2002 means the key was used in the meantime.
    if (err.code !== 'P2002') {
      await closeUnused();
      throw err;
    }
  }

  if (!created) {
    // Usually the same cart sent twice, and the other request was faster.
    await closeUnused();
    const placed = await findByKey(prisma, clientKey);
    if (mayReturn(placed, context)) return answerAgain(context, placed);
    const winner = await resolveEarlierOrder(context, input, request);
    if (winner.existing) return { order: winner.existing, checkoutUrl: winner.checkoutUrl };
    throw userError('Your earlier order just changed. Please try again.', 'CONFLICT');
  }

  if (replaced) realtime.orderUpdated(io, { ...replaced, status: 'CANCELLED' });
  if (!session) realtime.orderPlaced(io, created);
  return { order: created, checkoutUrl: session?.url ?? null };
}

async function cancelMyOrder(context, token) {
  const { prisma, io } = context;
  const order = await requireByToken(prisma, token);
  if (order.paymentStatus === 'PAID') {
    throw userError('This order is already paid. Please call us to cancel it.', 'CONFLICT');
  }
  if (order.status !== 'PENDING') {
    throw userError('This order can no longer be cancelled here. Please call us.', 'CONFLICT');
  }

  payments.assertPaymentKnown(order);
  if (order.stripeSessionId) paymentLimiter.take(context.ip);

  // Fails when Stripe cannot say whether it was paid: an order is never reported as
  // cancelled while the customer may have paid, or still can.
  const paidSession = await payments.closeSession(order.stripeSessionId);
  if (paidSession) {
    await payments.markPaid(context, order, paidSession);
    throw userError('This order is already paid. Please call us to cancel it.', 'CONFLICT');
  }

  const cancelled = await changeOrder(
    prisma,
    order.id,
    { status: 'PENDING', paymentStatus: 'UNPAID', stripeSessionId: order.stripeSessionId },
    { status: 'CANCELLED' },
  );
  if (!cancelled) {
    throw userError('This order just changed and was not cancelled. Please refresh.', 'CONFLICT');
  }
  const fresh = await getOrder(prisma, order.id);
  realtime.orderUpdated(io, fresh);
  return fresh;
}

module.exports = { placeOrder, cancelMyOrder };

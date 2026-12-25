const { userError } = require('../utils/errors');
const payments = require('./payments');
const { ORDER_INCLUDE, getOrder } = require('./orderQueries');

// The browser makes up a key for every order and sends it again when it never heard back.
// That way a lost answer does not turn into a second order.
function parseClientKey(key) {
  if (key === undefined || key === null) return null;
  if (!/^[A-Za-z0-9-]{16,64}$/.test(key)) {
    throw userError('Something is wrong with this page. Please refresh the page and try again.');
  }
  return key;
}

async function findByKey(prisma, clientKey) {
  if (!clientKey) return null;
  return prisma.order.findUnique({ where: { clientKey }, include: ORDER_INCLUDE });
}

// A guest's order has no owner: whoever knows its key may see it, as with a tracking link.
function mayReturn(order, { userId }) {
  return Boolean(order) && (!order.userId || order.userId === userId);
}

// The answer for an order that was placed before. If it cannot be paid right now there is
// no link; its tracking page still offers to pay, and says what is wrong.
async function answerAgain(context, order) {
  if (!payments.isAwaitingCard(order)) return { order, checkoutUrl: null };
  const link = await payments.retryPayment(context, order.trackingToken).catch(() => null);
  const fresh = await getOrder(context.prisma, order.id);
  return { order: fresh, checkoutUrl: payments.isAwaitingCard(fresh) && link ? link.url : null };
}

module.exports = { parseClientKey, findByKey, mayReturn, answerAgain };

const payments = require('./payments');
const { OPEN_STATUSES, ORDER_INCLUDE, findByToken } = require('./orderQueries');

const lineKey = ({ menuItemId, quantity, note }) => JSON.stringify([menuItemId, quantity, note]);
const cartKey = (lines) => lines.map(lineKey).sort().join();

// `request` holds columns of the order, plus its lines. The payment method is not one of
// them: someone who already paid by card and now picks cash still wants one order.
function isSameOrder(order, { lines, ...columns }) {
  return (
    Object.entries(columns).every(([column, value]) => order[column] === value) &&
    cartKey(order.items) === cartKey(lines)
  );
}

// The customer orders a cart again that they already sent. Works out what should happen
// to the order from the first time:
//   { existing, checkoutUrl }  it already is the order they want, so return that one
//   { unpaid }                 withdraw it when the new order is placed
//   {}                         it has nothing to do with the new order
async function resolveEarlierOrder(context, { replacesToken, paymentMethod }, request) {
  const { prisma } = context;
  const given = await findByToken(prisma, replacesToken);

  // Someone who pressed twice, or never received the first answer, sends the token of an
  // order that was replaced already. Continue with the order that took its place.
  let order = given;
  while (order?.supersededAt) {
    order = await prisma.order.findUnique({
      where: { replacesId: order.id },
      include: ORDER_INCLUDE,
    });
  }
  if (!order || !OPEN_STATUSES.includes(order.status)) return {};
  const isReplacement = order.id !== given.id;
  const isSame = isSameOrder(order, request);

  if (!payments.isAwaitingCard(order)) {
    const paidByCard = order.paymentMethod === 'CARD' && order.paymentStatus === 'PAID';
    return isSame && (isReplacement || paidByCard) ? { existing: order, checkoutUrl: null } : {};
  }
  // From the first release: nobody knows whether it was paid, so leave it alone.
  if (!order.stripeSessionId) return {};

  // No answer is fine here. closeSession asks again before anything is withdrawn.
  const session = await payments.findSession(order.stripeSessionId).catch(() => null);
  if (session?.payment_status === 'paid') {
    const paid = await payments.markPaid(context, order, session);
    return isSame ? { existing: paid, checkoutUrl: null } : {};
  }
  if (isReplacement && isSame && paymentMethod === 'CARD' && session?.status === 'open') {
    return { existing: order, checkoutUrl: session.url };
  }
  return { unpaid: order };
}

module.exports = { isSameOrder, resolveEarlierOrder };

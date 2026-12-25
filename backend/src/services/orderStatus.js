const realtime = require('../realtime');
const { userError } = require('../utils/errors');
const { OPEN_STATUSES, getOrder, changeOrder } = require('./orderQueries');

const FLOW = [...OPEN_STATUSES, 'COMPLETED'];

const LABELS = {
  PENDING: 'new',
  PREPARING: 'preparing',
  READY: 'ready',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

function canMove(from, to) {
  if (to === 'CANCELLED') return OPEN_STATUSES.includes(from);
  if (from === 'CANCELLED') return to === 'PENDING';
  return Math.abs(FLOW.indexOf(from) - FLOW.indexOf(to)) === 1;
}

// Cash is collected when the order is handed over, and undoing that step undoes the
// payment too.
function cashChange(order, status) {
  if (order.paymentMethod !== 'CASH') return {};
  if (status === 'COMPLETED') return { paymentStatus: 'PAID', paidAt: new Date() };
  if (order.status === 'COMPLETED') return { paymentStatus: 'UNPAID', paidAt: null };
  return {};
}

function conflict(actual) {
  return userError(
    `Someone else already moved this order. It is now ${LABELS[actual]}.`,
    'CONFLICT',
  );
}

async function updateOrderStatus({ prisma, io }, { orderId, status, expectedStatus }) {
  const order = await getOrder(prisma, orderId);
  if (!order) throw userError('Order not found', 'NOT_FOUND');
  if (order.status === status) return order;
  if (expectedStatus && order.status !== expectedStatus) throw conflict(order.status);
  if (!order.placedAt) {
    throw userError('This order is still waiting for payment', 'CONFLICT');
  }
  if (!canMove(order.status, status)) {
    throw userError(`An order that is ${LABELS[order.status]} cannot become ${LABELS[status]}`);
  }

  // Matching the payment method as well keeps cashChange right if a card payment for
  // the same order lands in between.
  const moved = await changeOrder(
    prisma,
    orderId,
    { status: order.status, paymentMethod: order.paymentMethod },
    { status, ...cashChange(order, status) },
  );
  const fresh = await getOrder(prisma, orderId);
  if (!moved) throw conflict(fresh.status);

  realtime.orderUpdated(io, fresh);
  return fresh;
}

module.exports = { updateOrderStatus };

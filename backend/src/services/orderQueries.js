const { userError } = require('../utils/errors');

const OPEN_STATUSES = ['PENDING', 'PREPARING', 'READY'];

const ORDER_INCLUDE = {
  items: { include: { menuItem: { include: { category: true } } } },
  statusHistory: { orderBy: { changedAt: 'asc' } },
  user: true,
};

function getOrder(prisma, id) {
  return prisma.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
}

async function findByToken(prisma, token) {
  // Tokens are UUIDs; anything longer is not worth a query.
  if (!token || token.length > 64) return null;
  return prisma.order.findUnique({ where: { trackingToken: token }, include: ORDER_INCLUDE });
}

async function requireByToken(prisma, token) {
  const order = await findByToken(prisma, token);
  if (!order) throw userError('Order not found', 'NOT_FOUND');
  return order;
}

// Changes an order only if it still matches `expected`, and records the new status.
// Returns whether it did: a false means someone else changed the order first.
async function changeOrderIn(tx, id, expected, data) {
  const { count } = await tx.order.updateMany({ where: { id, ...expected }, data });
  if (count === 0) return false;
  if (data.status) {
    await tx.orderStatusHistory.create({ data: { orderId: id, status: data.status } });
  }
  return true;
}

function changeOrder(prisma, id, expected, data) {
  return prisma.$transaction((tx) => changeOrderIn(tx, id, expected, data));
}

module.exports = {
  OPEN_STATUSES,
  ORDER_INCLUDE,
  getOrder,
  findByToken,
  requireByToken,
  changeOrder,
  changeOrderIn,
};

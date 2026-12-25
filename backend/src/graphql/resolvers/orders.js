const { requireUser, requireAdmin, refuseExpiredLogin } = require('../../utils/access');
const { placeOrder, cancelMyOrder } = require('../../services/orders');
const { confirmPayment, retryPayment, switchToCash } = require('../../services/payments');
const { updateOrderStatus } = require('../../services/orderStatus');
const { OPEN_STATUSES, ORDER_INCLUDE, findByToken } = require('../../services/orderQueries');

const DAY = 24 * 60 * 60 * 1000;

const Query = {
  myOrders: async (_parent, _args, context) => {
    requireUser(context);
    return context.prisma.order.findMany({
      // An order that was replaced by a newer one is noise to the customer.
      where: { userId: context.userId, supersededAt: null },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  },

  trackOrder: async (_parent, { token }, context) => findByToken(context.prisma, token),

  activeOrders: async (_parent, _args, context) => {
    await requireAdmin(context);
    return context.prisma.order.findMany({
      where: { placedAt: { not: null }, status: { in: OPEN_STATUSES } },
      include: ORDER_INCLUDE,
      orderBy: { placedAt: 'asc' },
    });
  },

  recentOrders: async (_parent, { limit }, context) => {
    await requireAdmin(context);
    return context.prisma.order.findMany({
      where: { placedAt: { not: null }, status: { in: ['COMPLETED', 'CANCELLED'] } },
      include: ORDER_INCLUDE,
      orderBy: { placedAt: 'desc' },
      take: Math.min(Math.max(limit ?? 20, 1), 100),
    });
  },

  awaitingPaymentCount: async (_parent, _args, context) => {
    await requireAdmin(context);
    return context.prisma.order.count({
      where: {
        status: 'PENDING',
        paymentStatus: 'UNPAID',
        paymentMethod: 'CARD',
        // A Stripe session lives for 24 hours. Older ones were abandoned.
        createdAt: { gte: new Date(Date.now() - DAY) },
      },
    });
  },
};

const Mutation = {
  placeOrder: async (_parent, { input }, context) => {
    refuseExpiredLogin(context);
    return placeOrder(context, input);
  },
  retryPayment: (_parent, { token }, context) => retryPayment(context, token),
  confirmPayment: (_parent, { token }, context) => confirmPayment(context, token),
  switchToCash: (_parent, { token }, context) => switchToCash(context, token),
  cancelMyOrder: (_parent, { token }, context) => cancelMyOrder(context, token),
  updateOrderStatus: async (_parent, args, context) => {
    await requireAdmin(context);
    return updateOrderStatus(context, args);
  },
};

const types = {
  Order: {
    items: (order, _args, { prisma }) =>
      order.items ??
      prisma.orderItem.findMany({
        where: { orderId: order.id },
        include: { menuItem: { include: { category: true } } },
      }),
    statusHistory: (order, _args, { prisma }) =>
      order.statusHistory ??
      prisma.orderStatusHistory.findMany({
        where: { orderId: order.id },
        orderBy: { changedAt: 'asc' },
      }),
    // A tracking link may be shared, so it must not expose the account behind it.
    user: (order, _args, { prisma, userId, viewerIsAdmin }) => {
      if (!order.userId || (order.userId !== userId && !viewerIsAdmin)) return null;
      return order.user ?? prisma.user.findUnique({ where: { id: order.userId } });
    },
  },
  OrderItem: {
    menuItem: (item, _args, { prisma }) =>
      item.menuItem ?? prisma.menuItem.findUnique({ where: { id: item.menuItemId } }),
  },
};

module.exports = { Query, Mutation, types };

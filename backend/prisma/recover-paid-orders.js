// Run once after upgrading from the first release. That one never recorded payments, so an
// order that was paid just before the upgrade looks unpaid and the kitchen does not see it.
// Asks Stripe which of those orders were paid:
//
//   npm run db:recover-paid              list them, change nothing
//   npm run db:recover-paid -- --yes     record the payments, so the kitchen gets the orders
const { AWAITING_CARD, markPaid } = require('../src/services/payments');

const HOUR = 60 * 60 * 1000;

// Nobody listens here. The kitchen board shows the orders the next time it loads.
const SILENT_IO = { to: () => ({ emit: () => {} }) };

// Every card order placed since the first release has a session.
function findOldOrders(prisma) {
  return prisma.order.findMany({
    where: { ...AWAITING_CARD, placedAt: null, stripeSessionId: null },
    orderBy: { createdAt: 'asc' },
  });
}

async function findPayments(prisma, stripe) {
  const orders = await findOldOrders(prisma);
  if (orders.length === 0) return [];

  const byId = new Map(orders.map((order) => [order.id, order]));
  // An hour earlier, in case the clocks of the database and Stripe differ.
  const since = Math.floor((orders[0].createdAt.getTime() - HOUR) / 1000);
  const sessions = stripe.checkout.sessions.list({
    status: 'complete',
    created: { gte: since },
    limit: 100,
  });

  const payments = [];
  for await (const session of sessions) {
    const order = byId.get(session.metadata?.orderId);
    if (order && session.payment_status === 'paid') payments.push({ order, session });
  }
  // Stripe lists the newest first; the kitchen should get the oldest first.
  return payments.reverse();
}

function isFullAmount({ order, session }) {
  return session.currency === 'pkr' && session.amount_total === Math.round(order.total * 100);
}

function describe({ order, session }) {
  const amount = `${session.amount_total / 100} ${session.currency.toUpperCase()}`;
  return `Order #${order.orderNumber} of ${order.createdAt.toISOString()}, total ${order.total}: paid ${amount} (${session.id})`;
}

async function recoverPaidOrders({ prisma, stripe, write, log = console.log }) {
  const payments = await findPayments(prisma, stripe);
  if (payments.length === 0) {
    log('No unrecorded payments found.');
    return;
  }

  for (const payment of payments) {
    if (!isFullAmount(payment)) {
      log(`${describe(payment)}. The amount does not match, left alone: check it in Stripe.`);
      continue;
    }
    log(describe(payment));
    if (write) await markPaid({ prisma, io: SILENT_IO }, payment.order, payment.session);
  }

  log(
    write
      ? 'Done. Reload the kitchen board to see the orders.'
      : 'Nothing was changed. Check in Stripe that none of these was refunded, then add --yes to record them.',
  );
}

function main() {
  require('dotenv').config();
  const { PrismaClient } = require('@prisma/client');
  const { getStripe } = require('../src/utils/stripe');

  const prisma = new PrismaClient();
  console.log(`Target database: ${new URL(process.env.DATABASE_URL).host}`);
  return Promise.resolve()
    .then(() => recoverPaidOrders({ prisma, stripe: getStripe(), write: process.argv.includes('--yes') }))
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}

if (require.main === module) main();

module.exports = { recoverPaidOrders };

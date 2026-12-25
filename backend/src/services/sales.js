const { Prisma } = require('@prisma/client');
const { userError } = require('../utils/errors');
const { storeTimezone, toLocal, fromLocal } = require('../utils/time');

const MAX_DAYS = 90;
const TOP_DISHES = 10;
const SOLD_STATUSES = ['PENDING', 'PREPARING', 'READY', 'COMPLETED'];

const round = (value, digits = 2) => Number((value || 0).toFixed(digits));

// "current" is the last N calendar days on the restaurant's clock, up to now.
// "previous" is the N days before, stopped at the same time of day: comparing a
// morning with a whole day would always look like a bad day.
function salesWindows(days, now, timeZone) {
  const today = toLocal(now, timeZone);
  const { year, month, day } = today;
  const midnight = (daysAgo) => fromLocal({ year, month, day: day - daysAgo }, timeZone);
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(Date.UTC(year, month - 1, day - (days - 1 - i))).toISOString().slice(0, 10),
  );
  return {
    current: { from: midnight(days - 1), to: now },
    previous: {
      from: midnight(2 * days - 1),
      to: fromLocal({ ...today, day: day - days }, timeZone),
    },
    dates,
  };
}

// The columns are timestamps without a zone, in UTC. A Date parameter would arrive
// with one and be shifted by the database session's timezone, so send plain text.
const utc = (date) => Prisma.sql`${date.toISOString().slice(0, 23)}::text::timestamp`;

const soldIn = ({ from, to }) => Prisma.sql`
  o."placedAt" BETWEEN ${utc(from)} AND ${utc(to)}
  AND o."status" IN ('PENDING', 'PREPARING', 'READY', 'COMPLETED')`;

const placedIn = ({ from, to }) => ({ placedAt: { gte: from, lte: to } });

function byDayAndHour(prisma, window, timeZone) {
  return prisma.$queryRaw`
    SELECT to_char(placed.at, 'YYYY-MM-DD') AS "date",
           EXTRACT(HOUR FROM placed.at)::int AS "hour",
           COUNT(*)::int AS "orders",
           SUM(placed.total)::float8 AS "sales"
    FROM (
      SELECT o."total" AS total,
             o."placedAt" AT TIME ZONE 'UTC' AT TIME ZONE ${timeZone}::text AS at
      FROM "Order" o
      WHERE ${soldIn(window)}
    ) placed
    GROUP BY 1, 2`;
}

function topDishes(prisma, window) {
  return prisma.$queryRaw`
    SELECT dish."id" AS "menuItemId", dish."name", dish."imageUrl",
           SUM(item."quantity")::int AS "quantity",
           SUM(item."quantity" * item."priceAtOrder")::float8 AS "sales"
    FROM "Order" o
    JOIN "OrderItem" item ON item."orderId" = o."id"
    JOIN "MenuItem" dish ON dish."id" = item."menuItemId"
    WHERE ${soldIn(window)}
    GROUP BY dish."id"
    ORDER BY "quantity" DESC, "sales" DESC, dish."name"
    LIMIT ${TOP_DISHES}::int`;
}

// Minutes from the first time an order was started to the first time it was ready
// after that. Orders that never got there do not count.
async function averagePrepMinutes(prisma, window) {
  const [row] = await prisma.$queryRaw`
    SELECT AVG(EXTRACT(EPOCH FROM (ready.at - started.at)) / 60)::float8 AS "minutes"
    FROM "Order" o
    JOIN LATERAL (
      SELECT MIN(h."changedAt") AS at FROM "OrderStatusHistory" h
      WHERE h."orderId" = o."id" AND h."status" = 'PREPARING'
    ) started ON TRUE
    JOIN LATERAL (
      SELECT MIN(h."changedAt") AS at FROM "OrderStatusHistory" h
      WHERE h."orderId" = o."id" AND h."status" = 'READY' AND h."changedAt" > started.at
    ) ready ON TRUE
    WHERE ${soldIn(window)}`;
  return row?.minutes == null ? null : round(row.minutes, 1);
}

function toPeriod(sales, orders, prepMinutes) {
  return {
    sales: round(sales),
    orders,
    averageOrder: orders ? round(sales / orders) : 0,
    averagePrepMinutes: prepMinutes,
  };
}

function sumBuckets(rows, matches) {
  const matching = rows.filter(matches);
  return {
    sales: round(matching.reduce((sum, row) => sum + row.sales, 0)),
    orders: matching.reduce((sum, row) => sum + row.orders, 0),
  };
}

async function salesSummary(prisma, days, now = new Date()) {
  if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) {
    throw userError(`Choose a period between 1 and ${MAX_DAYS} days`);
  }

  const timeZone = storeTimezone();
  const { current, previous, dates } = salesWindows(days, now, timeZone);
  const sold = { status: { in: SOLD_STATUSES } };

  const [buckets, before, prep, prepBefore, dishes, unsoldDishes, cancelled] = await Promise.all([
    byDayAndHour(prisma, current, timeZone),
    prisma.order.aggregate({
      where: { ...placedIn(previous), ...sold },
      _sum: { total: true },
      _count: true,
    }),
    averagePrepMinutes(prisma, current),
    averagePrepMinutes(prisma, previous),
    topDishes(prisma, current),
    // Dishes marked sold out had no chance to sell, so they are left out.
    prisma.menuItem.findMany({
      where: {
        available: true,
        orderItems: { none: { order: { ...placedIn(current), ...sold } } },
      },
      include: { category: true },
      orderBy: { name: 'asc' },
    }),
    prisma.order.aggregate({
      where: { ...placedIn(current), status: 'CANCELLED' },
      _sum: { total: true },
      _count: true,
    }),
  ]);

  const total = sumBuckets(buckets, () => true);
  return {
    current: toPeriod(total.sales, total.orders, prep),
    previous: toPeriod(before._sum.total, before._count, prepBefore),
    byHour: Array.from({ length: 24 }, (_, hour) => ({
      hour,
      ...sumBuckets(buckets, (row) => row.hour === hour),
    })),
    byDay: dates.map((date) => ({ date, ...sumBuckets(buckets, (row) => row.date === date) })),
    topDishes: dishes.map((dish) => ({ ...dish, sales: round(dish.sales) })),
    unsoldDishes,
    cancelledCount: cancelled._count,
    cancelledValue: round(cancelled._sum.total),
  };
}

module.exports = { salesWindows, salesSummary };

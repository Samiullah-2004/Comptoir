// Fills a database with sample orders so the kitchen board and the insights page have
// something to show in a demo.
//
//   DEMO_PASSWORD=... npm run db:seed-demo -- --yes            add (or refresh) them
//   npm run db:seed-demo -- --yes --remove                     take them out again
//
// Every row it makes has an id that starts with "demo-". Nothing else is changed.
require('dotenv').config();
const { randomUUID } = require('crypto');
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');
const { calculateTotals } = require('../src/utils/pricing');
const { storeTimezone, toLocal, fromLocal } = require('../src/utils/time');

const prisma = new PrismaClient();

const PAST_ORDERS = 150;
const DAYS = 30;
const MINUTE = 60 * 1000;
const DEMO_ID = { startsWith: 'demo-' };

const USERS = [
  { id: 'demo-owner', email: 'owner@comptoir.demo', name: 'Sample Owner', role: 'ADMIN' },
  { id: 'demo-guest', email: 'guest@comptoir.demo', name: 'Sample Guest', role: 'CUSTOMER' },
];

const NAMES = [
  'Ayesha', 'Bilal', 'Fatima', 'Hamza', 'Hira', 'Imran', 'Kiran', 'Mahnoor', 'Nida', 'Omar',
  'Rabia', 'Saad', 'Sana', 'Tariq', 'Usman', 'Zainab',
];
const AREAS = ['Model Town', 'Gulberg', 'Johar Town', 'Cantt', 'Garden Town'];
const ORDER_NOTES = ['Please ring the bell twice', 'Call when you are outside', 'Extra napkins please'];
const DISH_NOTES = ['No onions please', 'Extra spicy', 'Sauce on the side', 'Cut into small slices'];

// How often an order comes in at each hour: a lunch peak, a bigger dinner peak.
const HOUR_WEIGHTS = {
  12: 5, 13: 10, 14: 8, 15: 3, 16: 2, 17: 3, 18: 6, 19: 11, 20: 14, 21: 12, 22: 7, 23: 3,
};

const ACTIVE = [
  { status: 'PENDING', age: 1, note: 'No onions please' },
  { status: 'PENDING', age: 4 },
  { status: 'PENDING', age: 8, orderNote: 'Please ring the bell twice' },
  { status: 'PREPARING', age: 11, note: 'Extra spicy' },
  { status: 'PREPARING', age: 15 },
  { status: 'READY', age: 20 },
  { status: 'READY', age: 25, orderNote: 'Call when you are outside' },
];

const chance = (probability) => Math.random() < probability;
const between = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const pick = (list) => list[between(0, list.length - 1)];

function pickWeighted(weights) {
  const entries = Object.entries(weights);
  let left = Math.random() * entries.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [value, weight] of entries) {
    left -= weight;
    if (left < 0) return value;
  }
  return entries[0][0];
}

function randomPastMoment(now, timeZone) {
  const today = toLocal(now, timeZone);
  for (;;) {
    const moment = fromLocal(
      {
        year: today.year,
        month: today.month,
        day: today.day - between(0, DAYS - 1),
        hour: Number(pickWeighted(HOUR_WEIGHTS)),
        minute: between(0, 59),
        second: between(0, 59),
      },
      timeZone,
    );
    // Leave the last hour to the active orders.
    if (moment.getTime() < now.getTime() - 60 * MINUTE) return moment;
  }
}

function pickDishes(menu) {
  const lines = new Map();
  const count = between(1, 4);
  while (lines.size < count) {
    const dish = pick(menu);
    lines.set(dish.id, { dish, quantity: chance(0.7) ? 1 : between(2, 3) });
  }
  return [...lines.values()];
}

// The moments an order passed through each status, up to `status`.
function timeline(status, start, now) {
  const events = [{ status: 'PENDING', changedAt: start }];
  if (status === 'CANCELLED') {
    return [...events, { status, changedAt: new Date(+start + between(2, 9) * MINUTE) }];
  }
  let time = +start;
  for (const [step, min, max] of [['PREPARING', 1, 6], ['READY', 9, 24], ['COMPLETED', 5, 25]]) {
    if (events[events.length - 1].status === status) break;
    time = Math.min(time + between(min, max) * MINUTE, now.getTime());
    events.push({ status: step, changedAt: new Date(time) });
  }
  return events;
}

function buildOrder(menu, { placedAt, status, note, orderNote }, now) {
  const id = `demo-${randomUUID()}`;
  const isDelivery = chance(0.65);
  const isCash = chance(0.55);
  const isAccount = chance(0.08);
  const person = between(1, 40);
  const dishes = pickDishes(menu);
  const subtotal = dishes.reduce((sum, { dish, quantity }) => sum + dish.price * quantity, 0);
  const events = timeline(status, placedAt, now);
  // Cash is paid at the door. A card order only reaches the kitchen once it is paid.
  const paidAt = !isCash ? placedAt : status === 'COMPLETED' ? events[events.length - 1].changedAt : null;

  return {
    order: {
      id,
      trackingToken: randomUUID(),
      userId: isAccount ? 'demo-guest' : null,
      status,
      ...calculateTotals(subtotal, isDelivery ? 'DELIVERY' : 'PICKUP'),
      paymentMethod: isCash ? 'CASH' : 'CARD',
      paymentStatus: paidAt ? 'PAID' : 'UNPAID',
      paidAt,
      fulfilment: isDelivery ? 'DELIVERY' : 'PICKUP',
      contactName: isAccount ? 'Sample Guest' : `${NAMES[person % NAMES.length]} (sample)`,
      phone: `03000000${String(person).padStart(3, '0')}`,
      address: isDelivery ? `Sample House ${between(1, 90)}, Street ${between(1, 20)}` : null,
      area: isDelivery ? pick(AREAS) : null,
      notes: orderNote ?? (chance(0.08) ? pick(ORDER_NOTES) : null),
      placedAt,
      createdAt: placedAt,
    },
    items: dishes.map(({ dish, quantity }, index) => ({
      id: `demo-${randomUUID()}`,
      orderId: id,
      menuItemId: dish.id,
      quantity,
      priceAtOrder: dish.price,
      note: index === 0 ? (note ?? (chance(0.06) ? pick(DISH_NOTES) : null)) : null,
    })),
    history: events.map((event) => ({ id: `demo-${randomUUID()}`, orderId: id, ...event })),
  };
}

async function removeOrders() {
  const where = { order: { id: DEMO_ID } };
  await prisma.orderItem.deleteMany({ where });
  await prisma.orderStatusHistory.deleteMany({ where });
  const { count } = await prisma.order.deleteMany({ where: { id: DEMO_ID } });
  return count;
}

async function removeUsers() {
  for (const { id, email } of USERS) {
    const orders = await prisma.order.count({ where: { userId: id } });
    if (orders === 0) {
      await prisma.user.deleteMany({ where: { id } });
      continue;
    }
    // Someone ordered with this account during a demo. Those orders are not ours to
    // delete, so keep the account but make sure nobody can use it.
    await prisma.user.update({ where: { id }, data: { role: 'CUSTOMER', passwordHash: 'disabled' } });
    console.log(`${email} has ${orders} orders of its own: kept the account, but disabled it.`);
  }
}

async function addUsers(password) {
  const passwordHash = await bcrypt.hash(password, 10);
  for (const user of USERS) {
    const existing = await prisma.user.findUnique({ where: { email: user.email } });
    if (existing && existing.id !== user.id) {
      throw new Error(`${user.email} already exists and was not made by this script.`);
    }
    await prisma.user.upsert({
      where: { id: user.id },
      create: { ...user, passwordHash },
      update: { role: user.role, passwordHash },
    });
  }
}

async function addOrders() {
  const menu = await prisma.menuItem.findMany({ where: { available: true } });
  if (menu.length < 4) throw new Error('Seed the menu first: npm run db:seed');

  const now = new Date();
  const timeZone = storeTimezone();
  const past = Array.from({ length: PAST_ORDERS }, () => ({
    placedAt: randomPastMoment(now, timeZone),
    status: chance(0.06) ? 'CANCELLED' : 'COMPLETED',
  }));
  const active = ACTIVE.map(({ age, ...rest }) => ({
    ...rest,
    placedAt: new Date(now.getTime() - age * MINUTE),
  }));

  // Oldest first, so that order numbers rise with time.
  const built = [...past, ...active]
    .sort((a, b) => a.placedAt - b.placedAt)
    .map((plan) => buildOrder(menu, plan, now));

  await prisma.order.createMany({ data: built.map(({ order }) => order) });
  await prisma.orderItem.createMany({ data: built.flatMap(({ items }) => items) });
  await prisma.orderStatusHistory.createMany({ data: built.flatMap(({ history }) => history) });
  return built.length;
}

async function main() {
  const remove = process.argv.includes('--remove');
  const password = process.env.DEMO_PASSWORD;
  console.log(`Target database: ${new URL(process.env.DATABASE_URL).host}`);

  if (!process.argv.includes('--yes')) {
    throw new Error(
      `This will ${remove ? 'remove the' : 'add'} sample orders and accounts. Add --yes to go ahead.`,
    );
  }
  if (!remove && (!password || password.length < 8)) {
    throw new Error('Set DEMO_PASSWORD (at least 8 characters): one of the accounts is an admin.');
  }

  const removed = await removeOrders();
  if (removed > 0) console.log(`${removed} sample orders removed.`);
  if (remove) {
    await removeUsers();
    return;
  }

  await addUsers(password);
  console.log(`${await addOrders()} sample orders added.`);
  console.log(`Accounts: ${USERS.map(({ email, role }) => `${email} (${role})`).join(', ')}`);
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

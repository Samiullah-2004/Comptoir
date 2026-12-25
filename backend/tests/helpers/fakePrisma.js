import { randomUUID } from 'node:crypto';

// A small in-memory stand-in for the Prisma client: enough of `where` to show that the
// guarded updates really guard. Every call yields once, as a database would, so that
// racing callers interleave; the check and write of an updateMany stay atomic.

const tick = () => new Promise((resolve) => setImmediate(resolve));

function matchesValue(actual, expected) {
  if (expected === null || typeof expected !== 'object' || expected instanceof Date) {
    return (actual ?? null) === expected;
  }
  return Object.entries(expected).every(([op, value]) => {
    if (op === 'in') return value.includes(actual);
    if (op === 'not') return (actual ?? null) !== value;
    if (op === 'gte') return actual != null && actual >= value;
    if (op === 'lte') return actual != null && actual <= value;
    throw new Error(`fakePrisma does not know the operator "${op}"`);
  });
}

const matches = (row, where = {}) =>
  Object.entries(where)
    .filter(([, value]) => value !== undefined)
    .every(([field, value]) => matchesValue(row[field], value));

function sortRows(rows, orderBy) {
  const rules = [orderBy ?? []].flat().flatMap((rule) => Object.entries(rule));
  return [...rows].sort((a, b) => {
    for (const [field, direction] of rules) {
      if (a[field] < b[field]) return direction === 'asc' ? -1 : 1;
      if (a[field] > b[field]) return direction === 'asc' ? 1 : -1;
    }
    return 0;
  });
}

function table(rows, { defaults = () => ({}), relations = () => ({}) } = {}) {
  const view = (row) => (row ? { ...row, ...relations(row) } : null);

  const model = {
    rows,
    findUnique: async ({ where }) => {
      await tick();
      return view(rows.find((row) => matches(row, where)));
    },
    findMany: async ({ where, orderBy, take } = {}) => {
      await tick();
      return sortRows(rows.filter((row) => matches(row, where)), orderBy).slice(0, take).map(view);
    },
    count: async ({ where } = {}) => {
      await tick();
      return rows.filter((row) => matches(row, where)).length;
    },
    create: async ({ data }) => {
      await tick();
      const row = { id: randomUUID(), ...defaults(), ...data };
      rows.push(row);
      return view(row);
    },
    updateMany: async ({ where, data }) => {
      await tick();
      const found = rows.filter((row) => matches(row, where));
      found.forEach((row) => Object.assign(row, data));
      return { count: found.length };
    },
    update: async ({ where, data }) => {
      const { count } = await model.updateMany({ where, data });
      if (count === 0) throw Object.assign(new Error('Record not found'), { code: 'P2025' });
      return view(rows.find((row) => matches(row, where)));
    },
    delete: async ({ where }) => {
      await tick();
      rows.splice(rows.findIndex((row) => matches(row, where)), 1);
    },
    upsert: async ({ where, create, update }) =>
      rows.some((row) => matches(row, where))
        ? model.update({ where, data: update })
        : model.create({ data: create }),
  };
  return model;
}

export function createFakePrisma({ users = [], categories = [], menuItems = [], orders = [] } = {}) {
  let nextNumber = 1001;
  const db = {
    user: table(users),
    category: table(categories),
    menuItem: table(menuItems),
    orderItem: table([]),
    orderStatusHistory: table([], { defaults: () => ({ changedAt: new Date() }) }),
    storeSettings: table([], {
      defaults: () => ({ acceptingOrders: true, closedMessage: null, etaMinMinutes: 30, etaMaxMinutes: 45 }),
    }),
  };

  db.category.aggregate = async () => ({
    _max: { sortOrder: Math.max(0, ...categories.map((c) => c.sortOrder ?? 0)) },
  });

  db.order = table(orders, {
    relations: (order) => ({
      user: users.find((user) => user.id === order.userId) ?? null,
      items: db.orderItem.rows
        .filter((item) => item.orderId === order.id)
        .map((item) => ({ ...item, menuItem: menuItems.find((m) => m.id === item.menuItemId) })),
      statusHistory: db.orderStatusHistory.rows.filter((event) => event.orderId === order.id),
    }),
  });

  db.order.create = async ({ data: { items, statusHistory, ...data } }) => {
    await tick();
    if (data.clientKey && orders.some((order) => order.clientKey === data.clientKey)) {
      throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
    }
    const order = { orderNumber: nextNumber++, createdAt: new Date(), supersededAt: null, paidAt: null, paymentStatus: 'UNPAID', ...data };
    orders.push(order);
    for (const item of items?.create ?? []) await db.orderItem.create({ data: { ...item, orderId: order.id } });
    if (statusHistory) await db.orderStatusHistory.create({ data: { ...statusHistory.create, orderId: order.id } });
    return db.order.findUnique({ where: { id: order.id } });
  };

  // One at a time, as the row lock would do for transactions on the same order.
  let previous = Promise.resolve();
  db.$transaction = (work) => {
    const result = previous.then(() => work(db));
    previous = result.catch(() => {});
    return result;
  };
  return db;
}

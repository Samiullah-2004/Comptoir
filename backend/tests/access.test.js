import { describe, it, expect, beforeEach } from 'vitest';
import { createContext, load, place, viewAs, ADMIN, CUSTOMER } from './helpers/context.js';

const { Mutation, Query, Order } = load('graphql/resolvers');

const ADMIN_ONLY = [
  ['activeOrders', Query.activeOrders, {}],
  ['recentOrders', Query.recentOrders, {}],
  ['awaitingPaymentCount', Query.awaitingPaymentCount, {}],
  ['salesSummary', Query.salesSummary, { days: 7 }],
  ['updateOrderStatus', Mutation.updateOrderStatus, { orderId: 'o', status: 'READY' }],
  ['updateStoreSettings', Mutation.updateStoreSettings, { acceptingOrders: false }],
  ['createCategory', Mutation.createCategory, { name: 'New' }],
  ['updateCategory', Mutation.updateCategory, { id: 'cat-1', name: 'New' }],
  ['deleteCategory', Mutation.deleteCategory, { id: 'cat-1' }],
  ['createMenuItem', Mutation.createMenuItem, { name: 'New', price: 1, categoryId: 'cat-1' }],
  ['updateMenuItem', Mutation.updateMenuItem, { id: 'item-1', price: 1 }],
  ['deleteMenuItem', Mutation.deleteMenuItem, { id: 'item-1' }],
];

let context;
beforeEach(() => {
  context = createContext();
});

describe.each(ADMIN_ONLY)('%s', (_name, resolver, args) => {
  it('refuses guests, customers and demoted admins', async () => {
    await expect(resolver(null, args, context)).rejects.toThrow('You must be logged in');
    await expect(resolver(null, args, viewAs(context, CUSTOMER.id))).rejects.toThrow('Only admins');

    // The token still says ADMIN; the database is what counts.
    context.prisma.user.rows.find((user) => user.id === ADMIN.id).role = 'CUSTOMER';
    await expect(resolver(null, args, { ...viewAs(context, ADMIN.id), role: 'ADMIN' })).rejects.toThrow(
      'Only admins',
    );
    expect(context.io.sent).toEqual([]);
  });
});

describe('customer data', () => {
  it('shows the account behind an order to its owner and to staff only', async () => {
    const customer = viewAs(context, CUSTOMER.id);
    const { order, token } = await place(customer);
    const tracked = await Query.trackOrder(null, { token }, context);

    expect(Order.user(tracked, {}, context)).toBeNull();
    expect(Order.user(tracked, {}, viewAs(context, 'someone-else'))).toBeNull();
    expect(Order.user(order, {}, customer).email).toBe(CUSTOMER.email);

    const admin = viewAs(context, ADMIN.id);
    const [active] = await Query.activeOrders(null, {}, admin);
    expect(Order.user(active, {}, admin).email).toBe(CUSTOMER.email);
  });

  it('finds an order by its tracking token only', async () => {
    const { order, token } = await place(context);
    expect((await Query.trackOrder(null, { token }, context)).id).toBe(order.id);
    expect(await Query.trackOrder(null, { token: order.id }, context)).toBeNull();
    expect(await Query.trackOrder(null, { token: 'x'.repeat(1000) }, context)).toBeNull();
  });

  it('needs a login for myOrders, newest first', async () => {
    await expect(Query.myOrders(null, {}, context)).rejects.toThrow('You must be logged in');
    const customer = viewAs(context, CUSTOMER.id);
    const older = await place(customer);
    const newer = await place(customer);
    await place(context);
    context.prisma.order.rows[0].createdAt = new Date(2020, 0, 1);
    const mine = await Query.myOrders(null, {}, customer);
    expect(mine.map(({ id }) => id)).toEqual([newer.order.id, older.order.id]);
  });
});

import { describe, it, expect, beforeEach } from 'vitest';
import {
  createContext, load, place, placeByCard, stored, viewAs, ADMIN, CUSTOMER,
} from './helpers/context.js';

const { Mutation, Query } = load('graphql/resolvers');

let context;
let admin;
beforeEach(() => {
  context = createContext();
  admin = viewAs(context, ADMIN.id);
});

const move = (order, status, expectedStatus, as = admin) =>
  Mutation.updateOrderStatus(null, { orderId: order.id, status, expectedStatus }, as);

describe('updateOrderStatus', () => {
  it('is for admins', async () => {
    const { order } = await place(context);
    await expect(move(order, 'PREPARING', undefined, context)).rejects.toThrow('You must be logged in');
    await expect(
      move(order, 'PREPARING', undefined, viewAs(context, CUSTOMER.id)),
    ).rejects.toThrow('Only admins can do that');
  });

  it('throws if the order does not exist', async () => {
    await expect(move({ id: 'missing' }, 'PREPARING')).rejects.toThrow('Order not found');
  });

  it('walks forward and back one step, recording each', async () => {
    const { order } = await place(context);
    for (const status of ['PREPARING', 'READY', 'PREPARING', 'READY', 'COMPLETED', 'READY']) {
      expect((await move(order, status)).status).toBe(status);
    }
    expect((await stored(context, order)).statusHistory.map((event) => event.status)).toEqual([
      'PENDING', 'PREPARING', 'READY', 'PREPARING', 'READY', 'COMPLETED', 'READY',
    ]);
  });

  it('does not skip steps', async () => {
    const { order } = await place(context);
    await expect(move(order, 'READY')).rejects.toThrow('cannot become ready');
    await expect(move(order, 'COMPLETED')).rejects.toThrow('cannot become completed');
  });

  it('cancels from any open state and restores to new', async () => {
    const { order } = await place(context);
    await move(order, 'PREPARING');
    await move(order, 'CANCELLED');
    await expect(move(order, 'PREPARING')).rejects.toThrow('cannot become preparing');
    expect((await move(order, 'PENDING')).status).toBe('PENDING');
  });

  it('does not cancel a completed order', async () => {
    const { order } = await place(context);
    for (const status of ['PREPARING', 'READY', 'COMPLETED']) await move(order, status);
    await expect(move(order, 'CANCELLED')).rejects.toThrow('cannot become cancelled');
  });

  it('ignores a move to the current status', async () => {
    const { order } = await place(context);
    context.io.sent.length = 0;
    expect((await move(order, 'PENDING')).status).toBe('PENDING');
    expect((await stored(context, order)).statusHistory).toHaveLength(1);
    expect(context.io.sent).toEqual([]);
  });

  it('tells staff and the customer following it, and nobody else', async () => {
    const { order, token } = await place(context);
    context.io.sent.length = 0;
    await move(order, 'PREPARING');
    expect(context.io.sent).toEqual([
      { room: 'admins', event: 'orderUpdated', payload: { id: order.id, orderNumber: order.orderNumber, status: 'PREPARING' } },
      { room: `track:${token}`, event: 'orderUpdated', payload: { token, status: 'PREPARING', paymentStatus: 'UNPAID' } },
    ]);
  });
});

describe('two people working the same board', () => {
  it('rejects a move that was based on an old status', async () => {
    const { order } = await place(context);
    await move(order, 'PREPARING', 'PENDING');
    await move(order, 'READY', 'PREPARING');
    await expect(move(order, 'CANCELLED', 'PENDING')).rejects.toMatchObject({
      message: 'Someone else already moved this order. It is now ready.',
      extensions: { code: 'CONFLICT' },
    });
    expect((await stored(context, order)).status).toBe('READY');
  });

  it('lets only one of two simultaneous moves win', async () => {
    const { order } = await place(context);
    const results = await Promise.allSettled([
      move(order, 'PREPARING', 'PENDING'),
      move(order, 'CANCELLED', 'PENDING'),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect((await stored(context, order)).statusHistory).toHaveLength(2);
  });
});

describe('payment and the board', () => {
  it('marks cash as paid on completion and undoes it when moved back', async () => {
    const { order } = await place(context);
    await move(order, 'PREPARING');
    expect((await move(order, 'READY')).paymentStatus).toBe('UNPAID');
    const completed = await move(order, 'COMPLETED');
    expect(completed.paymentStatus).toBe('PAID');
    expect(completed.paidAt).toBeInstanceOf(Date);
    expect(await move(order, 'READY')).toMatchObject({ paymentStatus: 'UNPAID', paidAt: null });
  });

  it('keeps a card order paid when it is moved back', async () => {
    const { order, token } = await placeByCard(context);
    context.stripe.pay('cs_1');
    await Mutation.confirmPayment(null, { token }, context);
    for (const status of ['PREPARING', 'READY', 'COMPLETED', 'READY']) await move(order, status);
    expect((await stored(context, order)).paymentStatus).toBe('PAID');
  });

  it('does not advance an order that is still waiting for payment', async () => {
    const { order } = await placeByCard(context);
    await expect(move(order, 'PREPARING')).rejects.toThrow('still waiting for payment');
  });
});

describe('recentOrders', () => {
  it('lists finished orders newest first and caps the limit', async () => {
    const at = (day) => new Date(Date.UTC(2026, 0, day));
    for (let day = 1; day <= 25; day++) {
      await context.prisma.order.create({
        data: { id: `o${day}`, status: day % 2 ? 'COMPLETED' : 'CANCELLED', placedAt: at(day) },
      });
    }
    await context.prisma.order.create({ data: { id: 'unplaced', status: 'CANCELLED', placedAt: null } });
    const list = async (limit) => (await Query.recentOrders(null, { limit }, admin)).map(({ id }) => id);

    expect(await list()).toHaveLength(20);
    expect(await list(2)).toEqual(['o25', 'o24']);
    expect(await list(500)).toHaveLength(25);
    expect(await list(-1)).toHaveLength(1);
  });
});

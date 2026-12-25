import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createContext, load, makeLegacy, place, placeByCard, stored } from './helpers/context.js';

const { recoverPaidOrders } = load('../prisma/recover-paid-orders.js');

let context;
let lines;
beforeEach(() => {
  context = createContext();
  lines = [];
});

const recover = (write) =>
  recoverPaidOrders({ prisma: context.prisma, stripe: context.stripe, write, log: (line) => lines.push(line) });

async function placeLegacy(overrides) {
  const { order } = await placeByCard(context, overrides);
  makeLegacy(context, order);
  return { order, sessionId: order.stripeSessionId };
}

describe('recovering orders paid on the first release', () => {
  it('lists a paid order, and records it only when told to', async () => {
    const { order, sessionId } = await placeLegacy();
    context.stripe.pay(sessionId);

    await recover(false);
    expect(lines.join('\n')).toContain(`#${order.orderNumber}`);
    expect(lines.join('\n')).toContain('--yes');
    expect(await stored(context, order)).toMatchObject({ paymentStatus: 'UNPAID', placedAt: null });

    await recover(true);
    const paid = await stored(context, order);
    expect(paid).toMatchObject({ status: 'PENDING', paymentStatus: 'PAID', stripeSessionId: sessionId });
    expect(paid.placedAt).toBeInstanceOf(Date);
    expect(paid.paidAt).toBeInstanceOf(Date);
  });

  it('changes nothing the second time', async () => {
    const { order, sessionId } = await placeLegacy();
    context.stripe.pay(sessionId);
    await recover(true);
    const before = await stored(context, order);
    lines = [];
    await recover(true);
    expect(await stored(context, order)).toEqual(before);
    expect(lines).toEqual(['No unrecorded payments found.']);
  });

  it('leaves unpaid, delayed and unknown payments alone', async () => {
    const open = await placeLegacy();
    const delayed = await placeLegacy();
    const other = await placeLegacy();
    context.stripe.sessions.get(delayed.sessionId).status = 'complete';
    context.stripe.pay(other.sessionId);
    context.stripe.sessions.get(other.sessionId).metadata = {};
    await recover(true);
    for (const { order } of [open, delayed, other]) {
      expect(await stored(context, order)).toMatchObject({ paymentStatus: 'UNPAID', placedAt: null });
    }
  });

  it('only looks at waiting orders of the first release', async () => {
    const current = await placeByCard(context);
    const cancelled = await placeLegacy();
    await place(context);
    context.prisma.order.rows.find(({ id }) => id === cancelled.order.id).status = 'CANCELLED';
    context.stripe.pay(current.order.stripeSessionId);
    context.stripe.pay(cancelled.sessionId);
    await recover(true);
    expect(context.stripe.checkout.sessions.list).not.toHaveBeenCalled();
    expect((await stored(context, cancelled.order)).paymentStatus).toBe('UNPAID');
  });

  it.each([['amount_total', 100], ['currency', 'usd']])('does not record a payment with another %s', async (field, value) => {
    const { order, sessionId } = await placeLegacy();
    context.stripe.pay(sessionId);
    context.stripe.sessions.get(sessionId)[field] = value;
    await recover(true);
    expect((await stored(context, order)).paymentStatus).toBe('UNPAID');
    expect(lines.join('\n')).toContain('does not match');
  });

  it('records an order once and reports the refund when it was paid twice', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { order, sessionId } = await placeLegacy();
    context.stripe.pay(sessionId);
    context.stripe.sessions.set('cs_second', { ...context.stripe.sessions.get(sessionId), id: 'cs_second' });
    await recover(true);
    expect((await stored(context, order)).stripeSessionId).toBe(sessionId);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('paid twice: refund cs_second'));
    warn.mockRestore();
  });

  it('puts the oldest order first', async () => {
    const orders = [await placeLegacy(), await placeLegacy()];
    orders.forEach(({ sessionId }) => context.stripe.pay(sessionId));
    await recover(true);
    const [first, second] = await Promise.all(orders.map(({ order }) => stored(context, order)));
    expect(first.placedAt.getTime()).toBeLessThanOrEqual(second.placedAt.getTime());
    expect(lines[0]).toContain(`#${first.orderNumber}`);
  });
});

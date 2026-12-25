import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import Stripe from 'stripe';
import {
  createContext, load, makeLegacy, place, placeByCard, stored, stripeDown, viewAs, ADMIN, FRIES, ZINGER,
} from './helpers/context.js';

const { Mutation, Query } = load('graphql/resolvers');
const { markPaid } = load('services/payments.js');
const { mountWebhooks } = load('webhooks.js');
const { paymentLimiter } = load('utils/rateLimit.js');
const express = load('../node_modules/express');

let context;
let app;
beforeEach(() => {
  context = createContext();
  app = express();
  mountWebhooks(app, context);
});

const confirm = (token) => Mutation.confirmPayment(null, { token }, context);

function deliver(session, { type = 'checkout.session.completed', secret = 'whsec_test' } = {}) {
  const payload = JSON.stringify({ id: 'evt_1', object: 'event', type, data: { object: session } });
  return request(app)
    .post('/webhooks/stripe')
    .set('content-type', 'application/json')
    .set('stripe-signature', Stripe.webhooks.generateTestHeaderString({ payload, secret }))
    .send(payload);
}

describe('stripe webhook', () => {
  it('marks the order paid and alerts the kitchen once, even when delivered twice', async () => {
    const { order } = await placeByCard(context);
    const session = context.stripe.pay('cs_1');
    expect((await deliver(session)).status).toBe(200);
    expect((await deliver(session)).status).toBe(200);

    const paid = await stored(context, order);
    expect(paid).toMatchObject({ paymentStatus: 'PAID', status: 'PENDING' });
    expect(paid.placedAt).toBeInstanceOf(Date);
    expect(paid.paidAt).toBeInstanceOf(Date);
    // One message to the kitchen and one to the customer; the repeat says nothing.
    expect(context.io.sent.map((message) => message.event)).toEqual(['newOrder', 'orderUpdated']);
  });

  it('rejects a wrong or missing signature', async () => {
    const { order } = await placeByCard(context);
    const session = context.stripe.pay('cs_1');
    expect((await deliver(session, { secret: 'whsec_wrong' })).status).toBe(400);
    expect((await request(app).post('/webhooks/stripe').send({ type: 'x' })).status).toBe(400);
    expect((await stored(context, order)).paymentStatus).toBe('UNPAID');
  });

  it('answers 503 until a secret is configured', async () => {
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', '');
    expect((await deliver({})).status).toBe(503);
    vi.unstubAllEnvs();
  });

  it('waits for a delayed payment to succeed', async () => {
    const { order } = await placeByCard(context);
    const session = { ...context.stripe.sessions.get('cs_1'), status: 'complete' };
    await deliver(session);
    expect((await stored(context, order)).paymentStatus).toBe('UNPAID');

    await deliver({ ...session, payment_status: 'paid' }, { type: 'checkout.session.async_payment_succeeded' });
    expect((await stored(context, order)).paymentStatus).toBe('PAID');
  });

  it('ignores other events and unknown orders', async () => {
    const { order } = await placeByCard(context);
    const session = context.stripe.pay('cs_1');
    expect((await deliver(session, { type: 'charge.refunded' })).status).toBe(200);
    expect((await deliver({ ...session, metadata: { orderId: 'other' } })).status).toBe(200);
    expect((await deliver({ ...session, metadata: null })).status).toBe(200);
    expect((await stored(context, order)).paymentStatus).toBe('UNPAID');
  });

  it('answers 500 when the database fails, so that Stripe retries', async () => {
    await placeByCard(context);
    const session = context.stripe.pay('cs_1');
    context.prisma.$transaction = async () => {
      throw new Error('database down');
    };
    expect((await deliver(session)).status).toBe(500);
  });
});

describe('confirmPayment', () => {
  it('asks Stripe, so it works without a webhook', async () => {
    const { token } = await placeByCard(context);
    context.stripe.pay('cs_1');
    expect(await confirm(token)).toMatchObject({ paymentStatus: 'PAID' });
    expect(context.io.named('newOrder')).toHaveLength(1);
  });

  it('returns the order unchanged when it is unpaid or Stripe is down', async () => {
    const { token } = await placeByCard(context);
    expect(await confirm(token)).toMatchObject({ paymentStatus: 'UNPAID', placedAt: null });
    context.stripe.checkout.sessions.retrieve.mockRejectedValue(new Error('timeout'));
    expect(await confirm(token)).toMatchObject({ paymentStatus: 'UNPAID' });
    expect(context.io.sent).toEqual([]);
  });

  it('returns a cash order as it is, and rejects an unknown token', async () => {
    const { token } = await place(context);
    expect(await confirm(token)).toMatchObject({ paymentStatus: 'UNPAID', paymentMethod: 'CASH' });
    await expect(confirm('unknown')).rejects.toThrow('Order not found');
  });

  it('races the webhook without alerting the kitchen twice', async () => {
    const { order, token } = await placeByCard(context);
    const session = context.stripe.pay('cs_1');
    const [a, , c] = await Promise.all([confirm(token), deliver(session), confirm(token)]);
    expect(a.paymentStatus).toBe('PAID');
    expect(c.paymentStatus).toBe('PAID');
    expect(context.io.named('newOrder')).toHaveLength(1);
    expect((await stored(context, order)).statusHistory).toHaveLength(1);
  });

  it('asks Stripe once, however many ask at the same time', async () => {
    const { token } = await placeByCard(context);
    await Promise.all(Array.from({ length: 50 }, () => confirm(token)));
    await confirm(token);
    expect(context.stripe.checkout.sessions.retrieve).toHaveBeenCalledTimes(1);
  });

  it('notices a payment a few seconds after an answer of "not paid yet"', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const { token } = await placeByCard(context);
      await confirm(token);
      context.stripe.pay('cs_1');
      vi.advanceTimersByTime(3000);
      expect(await confirm(token)).toMatchObject({ paymentStatus: 'PAID' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('returns the stored order, without asking Stripe, when one address asks too often', async () => {
    const { token } = await placeByCard(context);
    for (let i = 0; i < 120; i++) paymentLimiter.take(context.ip);
    expect(await confirm(token)).toMatchObject({ paymentStatus: 'UNPAID' });
    expect(context.stripe.checkout.sessions.retrieve).not.toHaveBeenCalled();
    for (const change of ['retryPayment', 'switchToCash', 'cancelMyOrder']) {
      await expect(Mutation[change](null, { token }, context)).rejects.toThrow('Too many payment requests');
    }
  });

  it('does not accept a payment that belongs to another order', async () => {
    const cheap = await placeByCard(context, { fulfilment: 'PICKUP' });
    const dear = await placeByCard(context);
    const session = context.stripe.pay(cheap.order.stripeSessionId);
    await markPaid(context, dear.order, session);
    expect((await stored(context, dear.order)).paymentStatus).toBe('UNPAID');
  });
});

describe('a payment that arrives after the order was cancelled', () => {
  it('revives an order that was only replaced by a newer one', async () => {
    const first = await placeByCard(context);
    await placeByCard(context, { replacesToken: first.token });
    expect((await stored(context, first.order)).status).toBe('CANCELLED');

    await deliver(context.stripe.pay('cs_1'));
    const revived = await stored(context, first.order);
    expect(revived).toMatchObject({ status: 'PENDING', paymentStatus: 'PAID', supersededAt: null });
    expect(revived.statusHistory.map((event) => event.status)).toEqual(['PENDING', 'CANCELLED', 'PENDING']);
    expect(context.io.named('newOrder')).toHaveLength(1);
  });

  it('does not cook an order the customer cancelled, but shows it as paid', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { order, token } = await placeByCard(context);
    await Mutation.cancelMyOrder(null, { token }, context);

    await deliver(context.stripe.pay('cs_1'));
    expect(await stored(context, order)).toMatchObject({ status: 'CANCELLED', paymentStatus: 'PAID' });
    expect(context.io.named('newOrder')).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('refund'));
    warn.mockRestore();
  });
});

describe('an order of the first release, which did not store its session', () => {
  it.each(['retryPayment', 'switchToCash', 'cancelMyOrder'])('refuses %s', async (change) => {
    const { order, token } = await placeByCard(context);
    makeLegacy(context, order);
    await expect(Mutation[change](null, { token }, context)).rejects.toThrow('This is an older order');
    expect(await stored(context, order)).toMatchObject({ status: 'PENDING', paymentMethod: 'CARD', placedAt: null });
    expect(context.stripe.checkout.sessions.create).toHaveBeenCalledTimes(1);
    expect(context.io.sent).toEqual([]);
  });

  it('still accepts its payment, and reports a second one', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { order } = await placeByCard(context);
    makeLegacy(context, order);
    const session = context.stripe.pay('cs_1');
    await deliver(session);
    await deliver(session);
    expect(await stored(context, order)).toMatchObject({ paymentStatus: 'PAID', stripeSessionId: 'cs_1' });
    expect(warn).not.toHaveBeenCalled();

    await deliver({ ...session, id: 'cs_other' });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('paid twice: refund cs_other'));
    expect(context.io.named('newOrder')).toHaveLength(1);
    warn.mockRestore();
  });
});

describe('retryPayment', () => {
  const retry = (token) => Mutation.retryPayment(null, { token }, context);

  it('reuses the session while it is open', async () => {
    const { token, checkoutUrl } = await placeByCard(context);
    expect(await retry(token)).toEqual({ url: checkoutUrl });
    expect(context.stripe.checkout.sessions.create).toHaveBeenCalledTimes(1);
  });

  it('opens a new session for the same amount when the old one expired', async () => {
    const { token, order } = await placeByCard(context);
    context.stripe.sessions.get('cs_1').status = 'expired';
    expect(await retry(token)).toEqual({ url: 'https://checkout.stripe.test/cs_2' });
    expect((await stored(context, order)).stripeSessionId).toBe('cs_2');
    const [[first], [second]] = context.stripe.checkout.sessions.create.mock.calls;
    expect(second).toEqual(first);
  });

  it('leaves one payable session when pressed twice', async () => {
    const { token, order } = await placeByCard(context);
    context.stripe.sessions.get('cs_1').status = 'expired';
    await Promise.allSettled([retry(token), retry(token)]);
    const open = [...context.stripe.sessions.values()].filter((session) => session.status === 'open');
    expect(open.map((session) => session.id)).toEqual([(await stored(context, order)).stripeSessionId]);
  });

  it('marks the order paid instead of charging twice', async () => {
    const { token, order } = await placeByCard(context);
    context.stripe.pay('cs_1');
    expect(await retry(token)).toEqual({ url: `https://shop.test/track/${token}?payment=success` });
    expect((await stored(context, order)).paymentStatus).toBe('PAID');
    await expect(retry(token)).rejects.toThrow('no longer waiting for a card payment');
  });

  it('is only for unpaid card orders', async () => {
    const { token } = await place(context);
    await expect(retry(token)).rejects.toThrow('no longer waiting for a card payment');
  });
});

describe('switchToCash', () => {
  const switchToCash = (token) => Mutation.switchToCash(null, { token }, context);

  it('closes the card session, then sends the order to the kitchen', async () => {
    const { token } = await placeByCard(context);
    const order = await switchToCash(token);
    expect(order).toMatchObject({ paymentMethod: 'CASH', paymentStatus: 'UNPAID' });
    expect(order.placedAt).toBeInstanceOf(Date);
    expect(context.stripe.sessions.get('cs_1').status).toBe('expired');
    expect(context.io.named('newOrder')).toHaveLength(1);
  });

  it('keeps it a paid card order when the payment already went through', async () => {
    const { token } = await placeByCard(context);
    context.stripe.pay('cs_1');
    expect(await switchToCash(token)).toMatchObject({ paymentMethod: 'CARD', paymentStatus: 'PAID' });
    expect(context.io.named('newOrder')).toHaveLength(1);
  });

  it('does nothing when Stripe cannot confirm that the session is closed', async () => {
    const { token, order } = await placeByCard(context);
    context.stripe.checkout.sessions.expire.mockRejectedValue(new Error('timeout'));
    await expect(switchToCash(token)).rejects.toThrow('could not check your card payment');
    expect(await stored(context, order)).toMatchObject({ paymentMethod: 'CARD', placedAt: null });
  });

  it('alerts the kitchen once when pressed twice', async () => {
    const { token } = await placeByCard(context);
    await Promise.allSettled([switchToCash(token), switchToCash(token)]);
    expect(context.io.named('newOrder')).toHaveLength(1);
  });
});

describe('an unpaid order with a dish that sold out since', () => {
  const sellOut = () => {
    context.prisma.menuItem.rows.find((dish) => dish.id === FRIES.id).available = false;
  };
  const items = [ZINGER, FRIES].map(({ id }) => ({ menuItemId: id, quantity: 1 }));

  it.each(['retryPayment', 'switchToCash'])('is not sent on by %s', async (change) => {
    const { token, order } = await placeByCard(context, { items });
    sellOut();
    await expect(Mutation[change](null, { token }, context)).rejects.toMatchObject({
      message: 'Fries is not currently available',
      extensions: { code: 'ITEM_UNAVAILABLE' },
    });
    expect(await stored(context, order)).toMatchObject({ status: 'PENDING', paymentMethod: 'CARD', placedAt: null });
    expect(context.io.sent).toEqual([]);
  });

  it.each(['confirmPayment', 'retryPayment', 'switchToCash'])('still reaches the kitchen through %s once paid', async (change) => {
    const { token, order } = await placeByCard(context, { items });
    sellOut();
    context.stripe.pay('cs_1');
    await Mutation[change](null, { token }, context);
    expect(await stored(context, order)).toMatchObject({ paymentStatus: 'PAID', paymentMethod: 'CARD' });
    expect(context.io.named('newOrder')).toHaveLength(1);
  });
});

describe('cancelMyOrder', () => {
  const cancel = (token) => Mutation.cancelMyOrder(null, { token }, context);

  it('cancels a new cash order and tells the kitchen', async () => {
    const { token, order } = await place(context);
    expect((await cancel(token)).status).toBe('CANCELLED');
    expect(context.io.named('orderUpdated').at(-2)).toEqual({
      room: 'admins',
      event: 'orderUpdated',
      payload: { id: order.id, orderNumber: order.orderNumber, status: 'CANCELLED' },
    });
  });

  it('closes the session of an unpaid card order', async () => {
    const { token } = await placeByCard(context);
    await cancel(token);
    expect(context.stripe.sessions.get('cs_1').status).toBe('expired');
  });

  it('changes nothing when Stripe cannot say whether it was paid', async () => {
    const { token, order } = await placeByCard(context);
    context.stripe.pay('cs_1');
    stripeDown(context, { once: true });
    await expect(cancel(token)).rejects.toThrow('could not check your card payment');
    expect(await stored(context, order)).toMatchObject({ status: 'PENDING', paymentStatus: 'UNPAID' });

    await expect(cancel(token)).rejects.toThrow('already paid');
    expect(context.io.named('newOrder')).toHaveLength(1);
  });

  it('waits for a payment that is still being processed', async () => {
    const { token, order } = await placeByCard(context);
    context.stripe.sessions.get('cs_1').status = 'complete';
    await expect(cancel(token)).rejects.toThrow('still being processed');
    expect((await stored(context, order)).status).toBe('PENDING');
  });

  it('leaves no payable session behind when the payment is retried in another tab', async () => {
    const { token, order } = await placeByCard(context);
    const { sessions } = context.stripe.checkout;
    context.stripe.sessions.get('cs_1').status = 'expired';
    const retrieve = sessions.retrieve.getMockImplementation();
    sessions.retrieve.mockImplementationOnce(async (id) => {
      const session = await retrieve(id);
      await Mutation.retryPayment(null, { token }, context);
      return session;
    });
    await expect(cancel(token)).rejects.toThrow('just changed');
    expect(await stored(context, order)).toMatchObject({ status: 'PENDING', stripeSessionId: 'cs_2' });
  });

  it('refuses once the kitchen has started', async () => {
    const { token, order } = await place(context);
    await Mutation.updateOrderStatus(null, { orderId: order.id, status: 'PREPARING' }, viewAs(context, ADMIN.id));
    await expect(cancel(token)).rejects.toThrow('can no longer be cancelled');
  });

  it('refuses a paid order, also when only Stripe knows it is paid', async () => {
    const { token, order } = await placeByCard(context);
    context.stripe.pay('cs_1');
    await expect(cancel(token)).rejects.toThrow('already paid');
    expect(await stored(context, order)).toMatchObject({ status: 'PENDING', paymentStatus: 'PAID' });
    await expect(cancel(token)).rejects.toThrow('already paid');
  });
});

describe('what the kitchen sees', () => {
  it('never lists an unpaid card order as active, and counts it as awaiting payment', async () => {
    const admin = viewAs(context, ADMIN.id);
    const card = await placeByCard(context);
    const cash = await place(context);
    const active = async () => (await Query.activeOrders(null, {}, admin)).map((order) => order.id);

    expect(await active()).toEqual([cash.order.id]);
    expect(await Query.awaitingPaymentCount(null, {}, admin)).toBe(1);

    // Orders are listed by when they reached the kitchen, so the payment has to come later than the cash order.
    await new Promise((resolve) => setTimeout(resolve, 5));
    context.stripe.pay('cs_1');
    await confirm(card.token);
    expect(await active()).toEqual([cash.order.id, card.order.id]);
    expect(await Query.awaitingPaymentCount(null, {}, admin)).toBe(0);
  });

  it('does not count checkouts abandoned more than a day ago', async () => {
    const { order } = await placeByCard(context);
    const row = context.prisma.order.rows.find(({ id }) => id === order.id);
    row.createdAt = new Date(Date.now() - 25 * 60 * 60 * 1000);
    expect(await Query.awaitingPaymentCount(null, {}, viewAs(context, ADMIN.id))).toBe(0);
  });
});

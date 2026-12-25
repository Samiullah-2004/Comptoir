import { describe, it, expect, beforeEach } from 'vitest';
import {
  createContext, load, makeLegacy, place, placeByCard, stored, stripeDown, viewAs,
  ADMIN, CUSTOMER, FRIES, SOLD_OUT, ZINGER,
} from './helpers/context.js';

const { Mutation, Query } = load('graphql/resolvers');
const { orderLimiter } = load('utils/rateLimit.js');

let context;
beforeEach(() => {
  context = createContext();
});

const attempt = (overrides) => place(context, overrides);

describe('placeOrder: what is ordered', () => {
  it('rejects an empty order', async () => {
    await expect(attempt({ items: [] })).rejects.toThrow('Order must contain at least one item');
  });

  it('rejects zero or negative quantities', async () => {
    for (const quantity of [0, -3]) {
      await expect(attempt({ items: [{ menuItemId: ZINGER.id, quantity }] })).rejects.toThrow(
        'Each item quantity must be at least 1',
      );
    }
  });

  it('rejects a dish that does not exist or is sold out', async () => {
    await expect(attempt({ items: [{ menuItemId: 'nope', quantity: 1 }] })).rejects.toThrow(
      'One or more menu items not found',
    );
    await expect(attempt({ items: [{ menuItemId: SOLD_OUT.id, quantity: 1 }] })).rejects.toThrow(
      'Wings is not currently available',
    );
  });

  it('prices from the database across items and quantities', async () => {
    const { order } = await attempt({
      items: [
        { menuItemId: ZINGER.id, quantity: 2 },
        { menuItemId: FRIES.id, quantity: 3 },
      ],
    });
    // 1300 + 1050 = 2350, + 150 delivery + 118 tax (5%, rounded)
    expect(order).toMatchObject({ subtotal: 2350, deliveryFee: 150, tax: 118, total: 2618, status: 'PENDING' });
    expect(order.items.map((item) => item.priceAtOrder)).toEqual([650, 350]);
  });

  it('merges the same dish only when the note is the same', async () => {
    const { order } = await attempt({
      items: [
        { menuItemId: FRIES.id, quantity: 1 },
        { menuItemId: FRIES.id, quantity: 2, note: '  ' },
        { menuItemId: FRIES.id, quantity: 1, note: 'Extra salt' },
        { menuItemId: FRIES.id, quantity: 1, note: ' Extra salt ' },
      ],
    });
    expect(order.items.map(({ quantity, note }) => ({ quantity, note }))).toEqual([
      { quantity: 3, note: null },
      { quantity: 2, note: 'Extra salt' },
    ]);
  });

  it('caps a dish at 50 across lines with different notes', async () => {
    const items = [
      { menuItemId: FRIES.id, quantity: 30 },
      { menuItemId: FRIES.id, quantity: 21, note: 'No salt' },
    ];
    await expect(attempt({ items })).rejects.toThrow('You can order at most 50 of Fries');
    items[1].quantity = 20;
    await expect(attempt({ items })).resolves.toBeDefined();
  });

  it('limits the length of notes', async () => {
    const items = [{ menuItemId: FRIES.id, quantity: 1, note: 'x'.repeat(141) }];
    await expect(attempt({ items })).rejects.toThrow('Dish note is too long');
    await expect(attempt({ notes: 'x'.repeat(501) })).rejects.toThrow('Order note is too long');
  });
});

describe('placeOrder: who and where', () => {
  it('lets a guest order', async () => {
    const { order } = await attempt();
    expect(order.userId).toBeNull();
    expect(order.contactName).toBe('Ayesha');
  });

  it('links the order to a signed-in customer', async () => {
    const { order } = await place(viewAs(context, CUSTOMER.id));
    expect(order.userId).toBe(CUSTOMER.id);
  });

  it('treats a token for a deleted account as a guest', async () => {
    const { order } = await place(viewAs(context, 'deleted-user'));
    expect(order.userId).toBeNull();
  });

  it.each(['03001234567', '0300 1234567', '0300-1234567', '+923001234567', '+92 300 123-4567'])(
    'accepts the phone number %s',
    async (phone) => {
      const { order } = await attempt({ phone });
      expect(order.phone).toBe('03001234567');
    },
  );

  it.each(['', '12345', '0421 1234567', '030012345678', '+1 300 1234567', '0300123456a'])(
    'rejects the phone number "%s"',
    async (phone) => {
      await expect(attempt({ phone })).rejects.toThrow('valid mobile number');
    },
  );

  it('needs a name', async () => {
    await expect(attempt({ contactName: '  ' })).rejects.toThrow('Please enter your name');
  });

  it('needs an address and area for delivery', async () => {
    await expect(attempt({ address: ' ' })).rejects.toThrow('Please enter your address');
    await expect(attempt({ area: null })).rejects.toThrow('Please enter your area');
  });

  it('needs neither for pickup, and charges no delivery', async () => {
    const { order } = await attempt({ fulfilment: 'PICKUP', address: undefined, area: undefined });
    expect(order).toMatchObject({ deliveryFee: 0, subtotal: 1300, tax: 65, total: 1365, address: null });
  });
});

describe('placeOrder: when', () => {
  it('shows the closed message when the restaurant is not taking orders', async () => {
    const admin = viewAs(context, ADMIN.id);
    await Mutation.updateStoreSettings(null, { acceptingOrders: false }, admin);
    await expect(attempt()).rejects.toThrow('We are not taking orders right now');

    await Mutation.updateStoreSettings(null, { closedMessage: 'Back after Eid' }, admin);
    await expect(attempt()).rejects.toThrow('Back after Eid');
    expect(context.prisma.order.rows).toHaveLength(0);
  });

  it('stops an address from placing more than 30 orders an hour', async () => {
    for (let i = 0; i < 30; i++) orderLimiter.take(context.ip);
    await expect(attempt()).rejects.toThrow('Too many orders');
    await expect(place({ ...context, ip: '198.51.100.1' })).resolves.toBeDefined();
  });
});

describe('placeOrder: cash', () => {
  it('goes to the kitchen at once, and only admins hear about it', async () => {
    const { order, checkoutUrl } = await attempt();
    expect(checkoutUrl).toBeNull();
    expect(order.placedAt).toBeInstanceOf(Date);
    expect(order.paymentStatus).toBe('UNPAID');
    expect(context.io.named('newOrder')).toEqual([
      { room: 'admins', event: 'newOrder', payload: { id: order.id, orderNumber: order.orderNumber } },
    ]);
    expect(context.io.sent.filter((message) => message.room === '*')).toEqual([]);
  });
});

describe('placeOrder: card', () => {
  it('returns a checkout link and keeps the kitchen out of it', async () => {
    const { order, checkoutUrl, token } = await placeByCard(context);
    expect(checkoutUrl).toBe('https://checkout.stripe.test/cs_1');
    expect(order).toMatchObject({ placedAt: null, paymentStatus: 'UNPAID', stripeSessionId: 'cs_1' });
    expect(context.io.sent).toEqual([]);

    const [params] = context.stripe.checkout.sessions.create.mock.calls[0];
    expect(params.metadata).toEqual({ orderId: order.id });
    expect(params.success_url).toBe(`https://shop.test/track/${token}?payment=success`);
    expect(params.cancel_url).toBe(`https://shop.test/track/${token}?payment=cancelled`);
  });

  it('charges on Stripe exactly what the order says', async () => {
    const charged = ([params]) =>
      params.line_items.reduce((sum, line) => sum + line.price_data.unit_amount * line.quantity, 0) / 100;
    const names = ([params]) => params.line_items.map((line) => line.price_data.product_data.name);

    const delivery = await placeByCard(context);
    const pickup = await placeByCard(context, { fulfilment: 'PICKUP' });
    const [first, second] = context.stripe.checkout.sessions.create.mock.calls;
    expect(charged(first)).toBe(delivery.order.total);
    expect(names(first)).toEqual(['Zinger Burger', 'Delivery fee', 'Tax (5%)']);
    expect(charged(second)).toBe(pickup.order.total);
    expect(names(second)).toEqual(['Zinger Burger', 'Tax (5%)']);
  });

  it.each([10.005, 0.333, 99.99])('charges what the order says for a price of %f', async (price) => {
    context.prisma.menuItem.rows[0].price = price;
    const items = [{ menuItemId: ZINGER.id, quantity: 50 }];
    const { order } = await placeByCard(context, { fulfilment: 'PICKUP', items });
    const [[{ line_items }]] = context.stripe.checkout.sessions.create.mock.calls;
    const paisa = line_items.reduce((sum, line) => sum + line.price_data.unit_amount * line.quantity, 0);
    expect(order.total).toBe(paisa / 100);
  });

  it('leaves no order behind when Stripe fails', async () => {
    context.stripe.checkout.sessions.create.mockRejectedValue(new Error('No such key: sk_live_123'));
    await expect(placeByCard(context)).rejects.toThrow('Card payments are not responding');
    expect(context.prisma.order.rows).toHaveLength(0);
  });

  it('closes the session when the order cannot be saved', async () => {
    context.prisma.order.create = async () => {
      throw new Error('database down');
    };
    await expect(placeByCard(context)).rejects.toThrow('database down');
    expect(context.stripe.sessions.get('cs_1').status).toBe('expired');
  });

  it('asks for cash when no Stripe key is configured', async () => {
    const key = process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_SECRET_KEY;
    try {
      await expect(placeByCard(context)).rejects.toThrow('Please choose cash');
      expect((await Query.storeSettings(null, {}, context)).cardPaymentsEnabled).toBe(false);
    } finally {
      process.env.STRIPE_SECRET_KEY = key;
    }
  });
});

describe('placeOrder: replacing an earlier checkout', () => {
  it('cancels the unpaid order and expires its session', async () => {
    const first = await placeByCard(context);
    const second = await placeByCard(context, { replacesToken: first.token });

    expect(second.order.id).not.toBe(first.order.id);
    expect(await stored(context, first.order)).toMatchObject({ status: 'CANCELLED', paymentStatus: 'UNPAID' });
    expect(context.stripe.sessions.get('cs_1').status).toBe('expired');
    expect(context.io.named('newOrder')).toEqual([]);
  });

  it('returns the earlier order when it turns out to be paid', async () => {
    const first = await placeByCard(context);
    context.stripe.pay('cs_1');
    const second = await placeByCard(context, { replacesToken: first.token });

    expect(second).toMatchObject({ checkoutUrl: null });
    expect(second.order).toMatchObject({ id: first.order.id, status: 'PENDING', paymentStatus: 'PAID' });
    expect(context.prisma.order.rows).toHaveLength(1);
    expect(context.io.named('newOrder')).toHaveLength(1);
  });

  it('returns the earlier order when the webhook already marked it paid', async () => {
    const first = await placeByCard(context);
    context.stripe.pay('cs_1');
    await Mutation.confirmPayment(null, { token: first.token }, context);
    const second = await place(context, { replacesToken: first.token });
    expect(second.order.id).toBe(first.order.id);
    expect(context.prisma.order.rows).toHaveLength(1);
  });

  // The payment method does not count: it is paid, and "cash" was only a second attempt.
  it.each([
    ['another dish', { items: [{ menuItemId: FRIES.id, quantity: 1 }] }],
    ['another address', { address: 'House 99, Street 1' }],
  ])('places a new order for %s, and leaves the paid one alone', async (_what, change) => {
    const first = await placeByCard(context);
    context.stripe.pay('cs_1');
    // First only Stripe knows about the payment, then the order says so itself.
    const second = await place(context, { ...change, replacesToken: first.token });
    const third = await placeByCard(context, { ...change, replacesToken: first.token });

    expect(new Set([first, second, third].map(({ order }) => order.id)).size).toBe(3);
    expect(third.checkoutUrl).toBe('https://checkout.stripe.test/cs_2');
    expect(await stored(context, first.order)).toMatchObject({ status: 'PENDING', paymentStatus: 'PAID', supersededAt: null });
    expect(second.order.replacesId).toBeNull();
    expect(context.io.named('newOrder')).toHaveLength(2);
  });

  it.each([
    ['the same order', {}, 1],
    ['a different order', { fulfilment: 'PICKUP' }, 2],
  ])('handles %s when the payment lands at the last moment', async (_what, change, orders) => {
    const first = await placeByCard(context);
    const findDishes = context.prisma.menuItem.findMany;
    context.prisma.menuItem.findMany = async (args) => {
      context.stripe.pay('cs_1');
      return findDishes(args);
    };
    const second = await place(context, { ...change, replacesToken: first.token });
    expect(second.order.id === first.order.id).toBe(orders === 1);
    expect(context.prisma.order.rows).toHaveLength(orders);
    expect(await stored(context, first.order)).toMatchObject({ status: 'PENDING', paymentStatus: 'PAID' });
    expect(context.io.named('newOrder')).toHaveLength(orders);
  });

  // What the customer has in the end, whatever happened on the way.
  const openOrders = () => context.prisma.order.rows.filter((order) => order.status !== 'CANCELLED');
  const openSessions = () =>
    [...context.stripe.sessions.values()].filter((session) => session.status === 'open').map(({ id }) => id);

  it('keeps the earlier order when Stripe cannot say whether it was paid', async () => {
    const first = await placeByCard(context);
    context.stripe.pay('cs_1');
    stripeDown(context);
    await expect(place(context, { replacesToken: first.token })).rejects.toThrow('could not check your card payment');
    expect(openOrders().map((order) => order.id)).toEqual([first.order.id]);
    expect(context.io.sent).toEqual([]);

    context.stripe.checkout.sessions.expire.mockReset();
    context.stripe.checkout.sessions.retrieve.mockResolvedValue({ ...context.stripe.sessions.get('cs_1') });
    const second = await place(context, { replacesToken: first.token });
    expect(second.order).toMatchObject({ id: first.order.id, paymentStatus: 'PAID' });
    expect(context.io.named('newOrder')).toHaveLength(1);
  });

  it('keeps the earlier order payable when the new checkout cannot be opened', async () => {
    const first = await placeByCard(context);
    context.stripe.checkout.sessions.create.mockRejectedValueOnce(new Error('timeout'));
    await expect(placeByCard(context, { replacesToken: first.token })).rejects.toThrow('not responding');
    expect(await stored(context, first.order)).toMatchObject({ status: 'PENDING', supersededAt: null });

    const { url } = await Mutation.retryPayment(null, { token: first.token }, context);
    expect(url).toBe('https://checkout.stripe.test/cs_2');
  });

  it.each(['CASH', 'CARD'])('creates one order when the same cart is sent twice at once (%s)', async (paymentMethod) => {
    const first = await placeByCard(context);
    const again = () => place(context, { paymentMethod, replacesToken: first.token });
    const [a, b, c] = await Promise.all([again(), again(), again()]);

    expect(new Set([a, b, c].map(({ order }) => order.id)).size).toBe(1);
    expect(b.checkoutUrl).toBe(a.checkoutUrl);
    expect(openOrders()).toHaveLength(1);
    expect(openSessions()).toEqual(paymentMethod === 'CARD' ? [a.order.stripeSessionId] : []);
    expect(context.io.named('newOrder')).toHaveLength(paymentMethod === 'CARD' ? 0 : 1);
  });

  it.each(['CASH', 'CARD'])('returns the same order when the first answer got lost (%s)', async (paymentMethod) => {
    const first = await placeByCard(context);
    const second = await place(context, { paymentMethod, replacesToken: first.token });
    const third = await place(context, { paymentMethod, replacesToken: first.token });
    expect(third.order.id).toBe(second.order.id);
    expect(third.checkoutUrl).toBe(second.checkoutUrl);
    expect(openOrders()).toHaveLength(1);
  });

  it('honours a changed mind after a lost answer', async () => {
    const first = await placeByCard(context);
    await placeByCard(context, { replacesToken: first.token });
    const third = await place(context, { replacesToken: first.token });
    expect(third.order).toMatchObject({ paymentMethod: 'CASH' });
    expect(openOrders().map((order) => order.id)).toEqual([third.order.id]);
    expect(openSessions()).toEqual([]);
  });

  it('starts afresh when the replacement was cancelled', async () => {
    const first = await placeByCard(context);
    const second = await place(context, { replacesToken: first.token });
    await Mutation.cancelMyOrder(null, { token: second.token }, context);
    const third = await place(context, { replacesToken: first.token });
    expect(openOrders().map((order) => order.id)).toEqual([third.order.id]);
  });

  it('does not withdraw an order whose payment was retried in the meantime', async () => {
    const first = await placeByCard(context);
    const findUser = context.prisma.user.findUnique;
    context.prisma.user.findUnique = async (args) => {
      await Mutation.retryPayment(null, { token: first.token }, context);
      return findUser(args);
    };
    await expect(place({ ...context, userId: CUSTOMER.id }, { replacesToken: first.token })).rejects.toThrow('just changed');
    expect(await stored(context, first.order)).toMatchObject({ status: 'PENDING', stripeSessionId: 'cs_2' });
    expect(openOrders()).toHaveLength(1);
  });

  it.each([
    ['a dish sold out', () => { context.prisma.menuItem.rows[0].available = false; }],
    ['the shop closed', () => Mutation.updateStoreSettings(null, { acceptingOrders: false }, viewAs(context, ADMIN.id))],
  ])('finds an earlier payment even if %s since', async (_what, happen) => {
    const first = await placeByCard(context);
    context.stripe.pay('cs_1');
    await happen();
    const second = await place(context, { replacesToken: first.token });
    expect(second.order).toMatchObject({ id: first.order.id, paymentStatus: 'PAID' });
    expect(context.io.named('newOrder')).toHaveLength(1);
  });

  it('leaves an order of the first release alone', async () => {
    const first = await placeByCard(context);
    makeLegacy(context, first.order);
    const second = await place(context, { replacesToken: first.token });
    expect(second.order.id).not.toBe(first.order.id);
    expect((await stored(context, first.order)).status).toBe('PENDING');
  });

  it('leaves cash orders, finished orders and unknown tokens alone', async () => {
    const cash = await place(context);
    await place(context, { replacesToken: cash.token });
    expect((await stored(context, cash.order)).status).toBe('PENDING');
    await expect(place(context, { replacesToken: 'unknown' })).resolves.toBeDefined();
    expect(context.prisma.order.rows).toHaveLength(3);
  });

  it('keeps the earlier order when the new one is invalid', async () => {
    const first = await placeByCard(context);
    await expect(
      placeByCard(context, { replacesToken: first.token, items: [{ menuItemId: SOLD_OUT.id, quantity: 1 }] }),
    ).rejects.toThrow('not currently available');
    expect((await stored(context, first.order)).status).toBe('PENDING');
  });

  it('hides replaced orders from the customer history', async () => {
    const customer = viewAs(context, CUSTOMER.id);
    const first = await placeByCard(customer);
    const second = await placeByCard(customer, { replacesToken: first.token });
    const mine = await Query.myOrders(null, {}, customer);
    expect(mine.map((order) => order.id)).toEqual([second.order.id]);
  });
});

describe('placeOrder: sent again with the same key', () => {
  const clientKey = '4b1f0c52-9a3e-4d7b-8c61-2f0e5a7d9b13';
  const closeShop = () => Mutation.updateStoreSettings(null, { acceptingOrders: false }, viewAs(context, ADMIN.id));

  it('returns the cash order it already placed', async () => {
    const first = await place(context, { clientKey });
    const again = await place(context, { clientKey });
    expect(again.order.id).toBe(first.order.id);
    expect(again.checkoutUrl).toBeNull();
    expect(context.prisma.order.rows).toHaveLength(1);
    expect(context.io.named('newOrder')).toHaveLength(1);
  });

  it('returns it even when the contents changed, the shop closed, the dish sold out or the limit is reached', async () => {
    const first = await place(context, { clientKey });
    await closeShop();
    context.prisma.menuItem.rows[0].available = false;
    for (let i = 0; i < 29; i++) orderLimiter.take(context.ip);
    const again = await place(context, { clientKey, notes: 'Ring twice' });
    expect(again.order).toMatchObject({ id: first.order.id, notes: null });
  });

  it('returns the payment link of an unpaid card order, and none once it is paid', async () => {
    const first = await placeByCard(context, { clientKey });
    const again = await placeByCard(context, { clientKey });
    expect(again.order.id).toBe(first.order.id);
    expect(again.checkoutUrl).toBe(first.checkoutUrl);

    context.stripe.pay('cs_1');
    const paid = await placeByCard(context, { clientKey });
    expect(paid).toMatchObject({ checkoutUrl: null, order: { id: first.order.id, paymentStatus: 'PAID' } });
    expect(context.stripe.checkout.sessions.create).toHaveBeenCalledTimes(1);
  });

  it('opens a new payment page when the old one expired', async () => {
    const first = await placeByCard(context, { clientKey });
    context.stripe.sessions.get('cs_1').status = 'expired';
    const again = await placeByCard(context, { clientKey });
    expect(again).toMatchObject({ checkoutUrl: 'https://checkout.stripe.test/cs_2', order: { id: first.order.id } });
  });

  it('still returns the card order, without a link, while it cannot be paid', async () => {
    const first = await placeByCard(context, { clientKey });
    await closeShop();
    expect(await placeByCard(context, { clientKey })).toMatchObject({ checkoutUrl: null, order: { id: first.order.id } });
    stripeDown(context);
    expect(await placeByCard(context, { clientKey })).toMatchObject({ checkoutUrl: null, order: { id: first.order.id } });
  });

  it.each(['CASH', 'CARD'])('creates one order when sent twice at once (%s)', async (paymentMethod) => {
    const again = () => place(context, { paymentMethod, clientKey });
    const [a, b, c] = await Promise.all([again(), again(), again()]);
    expect(new Set([a, b, c].map(({ order }) => order.id)).size).toBe(1);
    expect(new Set([a, b, c].map(({ checkoutUrl }) => checkoutUrl)).size).toBe(1);
    expect(context.prisma.order.rows).toHaveLength(1);
    const open = [...context.stripe.sessions.values()].filter((session) => session.status === 'open');
    expect(open).toHaveLength(paymentMethod === 'CARD' ? 1 : 0);
    expect(context.io.named('newOrder')).toHaveLength(paymentMethod === 'CARD' ? 0 : 1);
  });

  it('never shows an order to someone else', async () => {
    const mine = await place(viewAs(context, CUSTOMER.id), { clientKey });
    for (const other of [ADMIN.id, null]) {
      const theirs = await place(viewAs(context, other), { clientKey });
      expect(theirs.order.id).not.toBe(mine.order.id);
      expect(theirs.order.userId).toBe(other);
    }
    expect((await place(viewAs(context, CUSTOMER.id), { clientKey })).order.id).toBe(mine.order.id);
  });

  it('finds the order of a guest who logged in before trying again', async () => {
    const first = await place(context, { clientKey });
    const again = await place(viewAs(context, CUSTOMER.id), { clientKey });
    expect(again.order.id).toBe(first.order.id);
  });

  it('places separate orders for separate keys, or for none', async () => {
    await place(context, { clientKey });
    await place(context, { clientKey: 'another-key-0123456789' });
    await place(context, { clientKey: null });
    await place(context);
    expect(context.prisma.order.rows).toHaveLength(4);
  });

  it.each(['', 'too-short', 'x'.repeat(65), 'has spaces in the key', 'semi;colon;0123456789', 'abcdefghijklmnop\n'])(
    'refuses the key "%s"',
    async (bad) => {
      await expect(attempt({ clientKey: bad })).rejects.toThrow('refresh the page');
      expect(context.prisma.order.rows).toHaveLength(0);
    },
  );
});

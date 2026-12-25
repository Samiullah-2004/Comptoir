import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createContext, load, orderInput, ADMIN, CUSTOMER } from './helpers/context.js';

const { createApp } = load('app.js');
const { generateToken } = load('utils/auth.js');
const jwt = load('../node_modules/jsonwebtoken');
const { Prisma } = load('../node_modules/@prisma/client');

let app;
let prisma;
beforeEach(async () => {
  prisma = { ...createContext().prisma, $queryRaw: vi.fn() };
  ({ app } = await createApp({ prismaClient: prisma }));
});

function graphql(query, { variables, token, ip = '203.0.113.7' } = {}) {
  const req = request(app).post('/graphql').set('x-forwarded-for', ip);
  if (token) req.set('authorization', `Bearer ${token}`);
  return req.send({ query, variables });
}

const PLACE = `mutation ($input: PlaceOrderInput!) {
  placeOrder(input: $input) {
    checkoutUrl
    order {
      trackingToken orderNumber total paymentStatus placedAt
      items { quantity menuItem { name } }
      statusHistory { status changedAt }
      user { email }
    }
  }
}`;

describe('GraphQL endpoint (integration)', () => {
  it('runs the categories query publicly, with no auth required', async () => {
    prisma.category.findMany = async () => [{ id: 'cat-1', name: 'Burgers', sortOrder: 1, menuItems: [] }];
    const res = await graphql('{ categories { id name sortOrder } }');
    expect(res.status).toBe(200);
    expect(res.body.data.categories).toEqual([{ id: 'cat-1', name: 'Burgers', sortOrder: 1 }]);
  });

  it('returns null for "me" when no auth token is provided', async () => {
    const res = await graphql('{ me { id email } }');
    expect(res.status).toBe(200);
    expect(res.body.data.me).toBeNull();
  });

  it('registers a new user end-to-end through the real HTTP layer', async () => {
    const res = await graphql(`mutation {
      register(name: "Sami", email: "sami@example.com", password: "password123") {
        token
        user { id email }
      }
    }`);
    expect(res.status).toBe(200);
    expect(res.body.data.register.token).toBeDefined();
    expect(res.body.data.register.user.email).toBe('sami@example.com');
  });

  it('takes a guest order and tracks it', async () => {
    const res = await graphql(PLACE, { variables: { input: orderInput() } });
    expect(res.body.errors).toBeUndefined();
    const { order, checkoutUrl } = res.body.data.placeOrder;
    expect(checkoutUrl).toBeNull();
    expect(order).toMatchObject({ orderNumber: 1001, total: 1515, paymentStatus: 'UNPAID', user: null });
    expect(order.items).toEqual([{ quantity: 2, menuItem: { name: 'Zinger Burger' } }]);

    const tracked = await graphql('query ($token: String!) { trackOrder(token: $token) { status } }', {
      variables: { token: order.trackingToken },
    });
    expect(tracked.body.data.trackOrder.status).toBe('PENDING');
  });

  it('returns the same order for the same key', async () => {
    const variables = { input: orderInput({ clientKey: '4b1f0c52-9a3e-4d7b-8c61-2f0e5a7d9b13' }) };
    const [first, again] = [await graphql(PLACE, { variables }), await graphql(PLACE, { variables })];
    expect(again.body.data.placeOrder).toEqual(first.body.data.placeOrder);
  });

  it.each([
    ['expired', () => jwt.sign({ userId: CUSTOMER.id }, process.env.JWT_SECRET, { expiresIn: -1 })],
    ['made-up', () => 'nonsense'],
  ])('refuses an order with an %s login instead of making it a guest order', async (_what, makeToken) => {
    const token = makeToken();
    const variables = { input: orderInput() };
    const res = await graphql(PLACE, { variables, token });
    expect(res.body.errors[0]).toMatchObject({
      message: 'Your login has expired. Log in again, or order as a guest.',
      extensions: { code: 'UNAUTHENTICATED' },
    });
    expect(prisma.order.rows).toHaveLength(0);

    // Logging in and reading the menu still work, and so does ordering without a login.
    expect((await graphql('{ me { id } menuItems { id } }', { token })).body.data.me).toBeNull();
    const login = await graphql('mutation { login(email: "sami@test", password: "wrong") { token } }', { token });
    expect(login.body.errors[0].message).toBe('Invalid email or password');
  });

  it.each(['', 'Bearer ', 'Bearer'])('takes the authorization header "%s" for a guest', async (header) => {
    const res = await request(app).post('/graphql').set('authorization', header)
      .send({ query: PLACE, variables: { input: orderInput() } });
    expect(res.body.data.placeOrder.order.user).toBeNull();
  });

  it('links the order to a customer who is logged in', async () => {
    const res = await graphql(PLACE, { variables: { input: orderInput() }, token: generateToken(CUSTOMER) });
    expect(res.body.data.placeOrder.order.user.email).toBe(CUSTOMER.email);
  });

  it('no longer has the mutations and query that this replaces', async () => {
    for (const query of ['{ allOrders { id } }', 'mutation { createOrder(items: []) { id } }', 'mutation { createCheckoutSession(orderId: "x") { url } }']) {
      expect((await graphql(query)).status).toBe(400);
    }
  });

  it('counts failed logins per customer behind the proxy', async () => {
    const login = (ip) =>
      graphql('mutation { login(email: "sami@test", password: "wrong") { token } }', { ip });
    prisma.user.rows.forEach((user) => {
      user.passwordHash = 'x';
    });
    for (let i = 0; i < 10; i++) await login('203.0.113.7');
    expect((await login('203.0.113.7')).body.errors[0].extensions.code).toBe('RATE_LIMITED');
    // A made-up address in front of the one the proxy adds does not help.
    expect((await login('1.2.3.4, 203.0.113.7')).body.errors[0].extensions.code).toBe('RATE_LIMITED');
    expect((await login('198.51.100.1')).body.errors[0].message).toBe('Invalid email or password');
  });

  it('turns "record not found" into a friendly message', async () => {
    prisma.menuItem.update = async () => {
      throw new Prisma.PrismaClientKnownRequestError('No record was found', { code: 'P2025', clientVersion: '6' });
    };
    const res = await graphql('mutation { updateMenuItem(id: "gone", price: 5) { id } }', { token: generateToken(ADMIN) });
    expect(res.body.errors[0]).toMatchObject({ message: expect.stringContaining('not found'), extensions: { code: 'NOT_FOUND' } });
  });

  it('hides database details', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    prisma.storeSettings.findUnique = async () => {
      throw new Prisma.PrismaClientInitializationError("Can't reach database at db.secret.host", '6');
    };
    const res = await graphql('{ storeSettings { acceptingOrders } }');
    expect(res.body.errors[0].extensions.code).toBe('SERVICE_UNAVAILABLE');
    expect(JSON.stringify(res.body)).not.toContain('secret');
    log.mockRestore();
  });

  it('mounts the Stripe webhook ahead of the JSON parser', async () => {
    const res = await request(app).post('/webhooks/stripe').send({ type: 'checkout.session.completed' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Invalid signature' });
  });

  it('reports database health on /health', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ '?column?': 1 }]);
    const ok = await request(app).get('/health');
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ status: 'ok', database: 'up' });

    prisma.$queryRaw.mockRejectedValueOnce(new Error('tenant/user not found'));
    const down = await request(app).get('/health');
    expect(down.status).toBe(503);
    expect(down.body.database).toBe('down');
  });
});

describe('query limits', () => {
  // Any query that reaches the database shows up here.
  let queries;
  beforeEach(() => {
    queries = [];
    for (const [name, model] of Object.entries(prisma)) {
      for (const method of ['findMany', 'findUnique']) {
        if (!model[method]) continue;
        const original = model[method];
        model[method] = (args) => {
          queries.push(`${name}.${method}`);
          return original(args);
        };
      }
    }
  });

  const aliases = (count, field) => Array.from({ length: count }, (_, i) => `f${i}: ${field}`).join(' ');

  it.each([
    ['a loop', '{ categories { menuItems { category { menuItems { id } } } } }', 'inside itself'],
    ['the other loop', '{ menuItems { category { menuItems { category { id } } } } }', 'inside itself'],
    ['a loop hidden in fragments', `{ categories { ...C } }
      fragment C on Category { menuItems { ...D } } fragment D on MenuItem { ... on MenuItem { category { menuItems { id } } } }`, 'inside itself'],
    ['many things at once', `mutation { ${aliases(11, 'confirmPayment(token: "x") { id }')} }`, 'too many things'],
    ['the same through a fragment', `{ ...Q } fragment Q on Query { ${aliases(11, 'me { id }')} }`, 'too many things'],
    ['too many fields', `{ menuItems { ${aliases(200, 'name')} } }`, 'too much at once'],
    ['fragments that multiply', `{ me { ...A } }
      ${['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((name, i, all) =>
        `fragment ${name} on User { ${all[i + 1] ? `...${all[i + 1]} ... on User { ...${all[i + 1]} }` : 'id'} }`).join(' ')}`, 'too much at once'],
  ])('refuses %s before touching the database', async (_what, query, message) => {
    const res = await graphql(query);
    expect(res.status).toBe(400);
    expect(res.body.errors.map((error) => error.message).join()).toContain(message);
    expect(queries).toEqual([]);
  });

  it('allows everything the schema can nest without repeating itself', async () => {
    const res = await graphql('{ menuItems { name category { name menuItems { name } } } }');
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data.menuItems[0].category.menuItems).toHaveLength(3);

    const token = generateToken(ADMIN);
    await graphql(PLACE, { variables: { input: orderInput() } });
    const board = await graphql('{ activeOrders { items { menuItem { category { name menuItems { id } } } } } }', { token });
    expect(board.body.data.activeOrders[0].items[0].menuItem.category.name).toBe('Burgers');
  });

  it('still answers introspection, which the developer tools need', async () => {
    const { getIntrospectionQuery } = load('../node_modules/graphql');
    expect((await graphql(getIntrospectionQuery())).body.errors).toBeUndefined();
  });

  it('survives a fragment that includes itself', async () => {
    const res = await graphql('{ me { ...A } } fragment A on User { id ...A }');
    expect(res.status).toBe(400);
  });
});

describe('the number of proxies in front of the server', () => {
  const start = async (hops) => {
    vi.stubEnv('TRUST_PROXY_HOPS', hops);
    ({ app } = await createApp({ prismaClient: prisma }));
  };
  afterEach(() => vi.unstubAllEnvs());

  it('can be set, so that customers do not share a rate limit', async () => {
    await start('2');
    prisma.user.rows.forEach((user) => {
      user.passwordHash = 'x';
    });
    const login = (ip) => graphql('mutation { login(email: "sami@test", password: "wrong") { token } }', { ip: `${ip}, 172.68.0.1` });
    for (let i = 0; i < 10; i++) await login('203.0.113.7');
    expect((await login('203.0.113.7')).body.errors[0].extensions.code).toBe('RATE_LIMITED');
    expect((await login('198.51.100.1')).body.errors[0].message).toBe('Invalid email or password');
  });

  it('says so in the log, once, when it is too low', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await start('');
    await graphql('{ me { id } }');
    expect(warn).not.toHaveBeenCalled();
    await graphql('{ me { id } }', { ip: '203.0.113.7, 172.68.0.1' });
    await graphql('{ me { id } }', { ip: '203.0.113.7, 172.68.0.1' });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('set it to 2'));
    warn.mockRestore();
  });

  it('has no advice when there is no proxy', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await start('0');
    await request(app).post('/graphql').send({ query: '{ me { id } }' });
    await request(app).post('/graphql').set('x-forwarded-for', '').send({ query: '{ me { id } }' });
    expect(warn).not.toHaveBeenCalled();
    await graphql('{ me { id } }');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('set it to 1'));
    warn.mockRestore();
  });

  it('refuses to start with a value that makes no sense', async () => {
    await expect(start('two')).rejects.toThrow('TRUST_PROXY_HOPS');
  });
});

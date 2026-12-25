import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createContext, load } from './helpers/context.js';

const bcrypt = load('../node_modules/bcrypt');
const { register, login } = load('graphql/resolvers').Mutation;
const { RateLimiter, registerLimiter } = load('utils/rateLimit.js');

const NEW_USER = { name: 'Sami', email: 'new@example.com', password: 'password123' };

let context;
beforeEach(() => {
  context = createContext();
});

describe('register', () => {
  it('throws if the email is already in use', async () => {
    await register(null, NEW_USER, context);
    await expect(register(null, { ...NEW_USER, email: ' New@Example.com ' }, context)).rejects.toThrow(
      'Email already in use',
    );
  });

  it('hashes the password before storing it (never stores plain text)', async () => {
    const { user } = await register(null, NEW_USER, context);
    expect(user.passwordHash).not.toBe('password123');
    expect(await bcrypt.compare('password123', user.passwordHash)).toBe(true);
  });

  it('returns a token and the created user on success', async () => {
    const result = await register(null, NEW_USER, context);
    expect(result.token).toBeDefined();
    expect(result.user.email).toBe('new@example.com');
  });

  it('allows 20 accounts an hour from one address', async () => {
    for (let i = 0; i < 20; i++) registerLimiter.take(context.ip);
    await expect(register(null, NEW_USER, context)).rejects.toThrow('Too many accounts');
  });
});

describe('login', () => {
  const attempt = (password, as = context) => login(null, { email: 'new@example.com', password }, as);
  const fail = () => expect(attempt('wrong-password')).rejects.toThrow('Invalid email or password');

  beforeEach(() => register(null, NEW_USER, context));

  it('returns a token when the password matches', async () => {
    const result = await attempt('password123');
    expect(result.token).toBeDefined();
    expect(result.user.email).toBe('new@example.com');
  });

  it('answers a wrong password and an unknown email the same way, doing the same work', async () => {
    const compare = vi.spyOn(bcrypt, 'compare');
    await fail();
    await expect(login(null, { email: 'nobody@example.com', password: 'x' }, context)).rejects.toThrow(
      'Invalid email or password',
    );
    expect(compare).toHaveBeenCalledTimes(2);
    expect(compare.mock.calls.every(([, hash]) => bcrypt.getRounds(hash) === 10)).toBe(true);
    compare.mockRestore();
  });

  it('blocks the right password too after 10 failures, but only for that address', async () => {
    for (let i = 0; i < 10; i++) await fail();
    await expect(attempt('password123')).rejects.toThrow('Too many failed sign-in attempts');
    await expect(attempt('password123', { ...context, ip: '198.51.100.1' })).resolves.toBeDefined();
  });

  it('does not count successful logins', async () => {
    for (let i = 0; i < 12; i++) await attempt('password123');
  });

  it('counts parallel attempts', async () => {
    const results = await Promise.allSettled(Array.from({ length: 15 }, () => attempt('wrong')));
    const blocked = results.filter(({ reason }) => /Too many/.test(reason.message));
    expect(blocked).toHaveLength(5);
  });
});

describe('RateLimiter', () => {
  it('forgets attempts once the window has passed', () => {
    vi.useFakeTimers();
    const limiter = new RateLimiter({ limit: 2, windowMs: 1000, message: 'Slow down' });
    limiter.take('a');
    vi.advanceTimersByTime(600);
    limiter.take('a');
    expect(() => limiter.take('a')).toThrow('Slow down');
    vi.advanceTimersByTime(500);
    limiter.take('a');
    expect(() => limiter.take('a')).toThrow('Slow down');
    vi.useRealTimers();
  });

  it('keeps a bounded number of keys', () => {
    const limiter = new RateLimiter({ limit: 1, windowMs: 1000, message: '', maxKeys: 100 });
    for (let i = 0; i < 1000; i++) limiter.take(`key-${i}`);
    expect(limiter.hits.size).toBe(100);
  });
});

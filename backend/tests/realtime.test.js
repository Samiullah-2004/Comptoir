import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createContext, createFakeIo, load, ADMIN, CUSTOMER } from './helpers/context.js';

const { attachRealtime, identifyAdmin, handleConnection, recheckAdmins } = load('realtime.js');
const { generateToken } = load('utils/auth.js');

let context;
beforeEach(() => {
  context = createContext();
});

async function connect(auth) {
  const handlers = {};
  const socket = {
    handshake: { auth },
    data: {},
    rooms: new Set(['socket-id']),
    join: (room) => socket.rooms.add(room),
    leave: (room) => socket.rooms.delete(room),
    disconnect: vi.fn(),
    on: (event, handler) => {
      handlers[event] = handler;
    },
    send: (event, payload) => handlers[event](payload),
  };
  const next = vi.fn();
  await identifyAdmin(context.prisma)(socket, next);
  expect(next).toHaveBeenCalledWith();
  handleConnection(socket);
  return socket;
}

describe('socket rooms', () => {
  it('lets a verified admin into the admins room', async () => {
    const socket = await connect({ token: generateToken(ADMIN) });
    expect(socket.rooms.has('admins')).toBe(true);
  });

  it.each([
    ['no auth', () => undefined],
    ['a guest', () => ({})],
    ['a customer', () => ({ token: generateToken(CUSTOMER) })],
    ['a forged role', () => ({ token: generateToken({ ...CUSTOMER, role: 'ADMIN' }) })],
    ['a broken token', () => ({ token: 'nonsense' })],
    ['a token of the wrong type', () => ({ token: { $ne: null } })],
  ])('keeps out %s', async (_name, auth) => {
    const socket = await connect(auth());
    expect(socket.rooms.has('admins')).toBe(false);
  });

  it('keeps out a demoted admin and survives a database error', async () => {
    context.prisma.user.rows.find(({ id }) => id === ADMIN.id).role = 'CUSTOMER';
    expect((await connect({ token: generateToken(ADMIN) })).rooms.has('admins')).toBe(false);

    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    context.prisma.user.findUnique = async () => {
      throw new Error('database down');
    };
    expect((await connect({ token: generateToken(ADMIN) })).rooms.has('admins')).toBe(false);
    log.mockRestore();
  });

  it('joins the room of a tracking token, and nothing else', async () => {
    const socket = await connect({});
    socket.send('trackOrder', 'token-1');
    for (const bad of ['', null, undefined, 42, {}, ['admins'], 'x'.repeat(65)]) {
      socket.send('trackOrder', bad);
    }
    socket.send('trackOrder', 'admins');
    expect([...socket.rooms]).toEqual(['socket-id', 'track:token-1', 'track:admins']);
  });

  it('limits how many orders one socket can follow', async () => {
    const socket = await connect({});
    for (let i = 0; i < 200; i++) socket.send('trackOrder', `token-${i}`);
    expect(socket.rooms.size).toBe(50);
  });
});

describe('checking the admins room again', () => {
  const MINUTE = 60 * 1000;
  const ioWith = (...sockets) => ({
    ...createFakeIo(),
    use: () => {},
    on: () => {},
    in: (room) => ({ fetchSockets: async () => sockets.filter((socket) => socket.rooms.has(room)) }),
  });
  const demote = () => {
    context.prisma.user.rows.find(({ id }) => id === ADMIN.id).role = 'CUSTOMER';
  };

  it('keeps an admin, and turns a demoted one into an ordinary visitor', async () => {
    const socket = await connect({ token: generateToken(ADMIN) });
    socket.send('trackOrder', 'token-1');
    await recheckAdmins(ioWith(socket), context.prisma);
    expect(socket.rooms.has('admins')).toBe(true);

    demote();
    await recheckAdmins(ioWith(socket), context.prisma);
    expect([...socket.rooms]).toEqual(['socket-id', 'track:token-1']);
    expect(socket.disconnect).not.toHaveBeenCalled();
  });

  it('removes an admin whose login expired', async () => {
    const socket = await connect({ token: generateToken(ADMIN) });
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 8 * 24 * 60 * MINUTE });
    try {
      await recheckAdmins(ioWith(socket), context.prisma);
      expect(socket.rooms.has('admins')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps everyone while the database is down', async () => {
    const socket = await connect({ token: generateToken(ADMIN) });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    context.prisma.user.findUnique = async () => {
      throw new Error('database down');
    };
    await recheckAdmins(ioWith(socket), context.prisma);
    expect(socket.rooms.has('admins')).toBe(true);
    log.mockRestore();
  });

  it('happens every five minutes, without keeping the server alive', async () => {
    const socket = await connect({ token: generateToken(ADMIN) });
    demote();
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      const timer = attachRealtime(ioWith(socket), context.prisma);
      expect(timer.hasRef()).toBe(false);
      vi.advanceTimersByTime(5 * MINUTE);
      await vi.waitFor(() => expect(socket.rooms.has('admins')).toBe(false));
    } finally {
      vi.useRealTimers();
    }
  });
});

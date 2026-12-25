const { verifyToken } = require('./utils/auth');
const { isAdmin } = require('./utils/access');

const ADMINS = 'admins';
const MAX_TOKEN_LENGTH = 64;
const MAX_ROOMS_PER_SOCKET = 50;
const RECHECK_EVERY = 5 * 60 * 1000;

const trackRoom = (token) => `track:${token}`;

// Checked before the connection is accepted, so an admin is in the room by the time
// the browser hears "connect" and cannot miss an order in between.
function identifyAdmin(prisma) {
  return async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const payload = typeof token === 'string' ? verifyToken(token) : null;
      socket.data.userId = payload?.userId;
      socket.data.loginEndsAt = payload ? payload.exp * 1000 : null;
      socket.data.isAdmin = await isAdmin(prisma, payload?.userId);
    } catch (err) {
      console.error('[realtime]', err.message);
      socket.data.isAdmin = false;
    }
    next();
  };
}

function handleConnection(socket) {
  if (socket.data.isAdmin) socket.join(ADMINS);

  socket.on('trackOrder', (token) => {
    if (typeof token !== 'string' || !token || token.length > MAX_TOKEN_LENGTH) return;
    if (socket.rooms.size >= MAX_ROOMS_PER_SOCKET) return;
    socket.join(trackRoom(token));
  });
}

// A connection can stay open for days, long after its login expired or the person stopped
// being an admin. They only leave the room: a browser that the server disconnects does not
// come back by itself, and would miss news about its own orders.
async function recheckAdmins(io, prisma) {
  try {
    for (const socket of await io.in(ADMINS).fetchSockets()) {
      const { userId, loginEndsAt } = socket.data;
      const allowed = loginEndsAt > Date.now() && (await isAdmin(prisma, userId));
      if (!allowed) socket.leave(ADMINS);
    }
  } catch (err) {
    // The database is down. Staff stay connected until it can answer.
    console.error('[realtime]', err.message);
  }
}

function attachRealtime(io, prisma) {
  io.use(identifyAdmin(prisma));
  io.on('connection', handleConnection);
  return setInterval(() => recheckAdmins(io, prisma), RECHECK_EVERY).unref();
}

function tellCustomer(io, { trackingToken: token, status, paymentStatus }) {
  io.to(trackRoom(token)).emit('orderUpdated', { token, status, paymentStatus });
}

// The kitchen should start on this order now.
function orderPlaced(io, order) {
  io.to(ADMINS).emit('newOrder', { id: order.id, orderNumber: order.orderNumber });
  tellCustomer(io, order);
}

function orderUpdated(io, order) {
  // Staff never saw an order that is still waiting for payment.
  if (order.placedAt) {
    io.to(ADMINS).emit('orderUpdated', {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
    });
  }
  tellCustomer(io, order);
}

function menuUpdated(io) {
  io.emit('menuUpdated', {});
}

module.exports = {
  attachRealtime,
  identifyAdmin,
  handleConnection,
  recheckAdmins,
  orderPlaced,
  orderUpdated,
  menuUpdated,
};

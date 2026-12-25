const { userError } = require('./errors');

function requireUser(context) {
  if (!context.userId) {
    throw userError('You must be logged in', 'UNAUTHENTICATED');
  }
}

// For what a guest may do as well. Someone who believes they are logged in should not end
// up with an order that is missing from their account.
function refuseExpiredLogin(context) {
  if (context.loginRejected) {
    throw userError('Your login has expired. Log in again, or order as a guest.', 'UNAUTHENTICATED');
  }
}

// The role comes from the database rather than the token, which stays valid for a
// week: a demoted admin loses access on their next request.
async function isAdmin(prisma, userId) {
  if (!userId) return false;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  return user?.role === 'ADMIN';
}

async function requireAdmin(context) {
  requireUser(context);
  if (!(await isAdmin(context.prisma, context.userId))) {
    throw userError('Only admins can do that', 'FORBIDDEN');
  }
  // Remembered for this request so that field resolvers can show staff-only data.
  context.viewerIsAdmin = true;
}

module.exports = { requireUser, refuseExpiredLogin, requireAdmin, isAdmin };

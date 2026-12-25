const bcrypt = require('bcrypt');
const { generateToken } = require('../../utils/auth');
const { userError } = require('../../utils/errors');
const { loginLimiter, registerLimiter } = require('../../utils/rateLimit');

// The hash of a random string nobody knows. Comparing against it makes a login for an
// unknown email take as long as a wrong password, so timing does not reveal accounts.
const UNKNOWN_USER_HASH = '$2b$10$vilqUEa.2Ba0jCTfMT/Hi.XvLE90FbM7BlEyM1k8Y2LSAMUSOAgX.';

const Query = {
  me: async (_parent, _args, context) => {
    if (!context.userId) return null;
    return context.prisma.user.findUnique({ where: { id: context.userId } });
  },
};

const Mutation = {
  register: async (_parent, { name, email, password }, context) => {
    name = name.trim();
    email = email.trim().toLowerCase();
    if (!name) {
      throw userError('Please enter your name');
    }
    if (name.length > 80) {
      throw userError('Please use a shorter name');
    }
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw userError('Please enter a valid email address');
    }
    if (password.length < 8) {
      throw userError('Password must be at least 8 characters');
    }
    registerLimiter.take(context.ip);

    const existing = await context.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw userError('Email already in use');
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await context.prisma.user.create({
      data: { name, email, passwordHash },
    });
    return { token: generateToken(user), user };
  },

  login: async (_parent, { email, password }, context) => {
    email = email.trim().toLowerCase();
    const forgetAttempt = loginLimiter.take(`${context.ip} ${email.slice(0, 254)}`);

    let user;
    let valid;
    try {
      user = await context.prisma.user.findUnique({ where: { email } });
      valid = await bcrypt.compare(password, user?.passwordHash ?? UNKNOWN_USER_HASH);
    } catch (err) {
      // Our own outage is not a failed attempt.
      forgetAttempt();
      throw err;
    }
    if (!user || !valid) {
      throw userError('Invalid email or password', 'UNAUTHENTICATED');
    }
    forgetAttempt();
    return { token: generateToken(user), user };
  },
};

module.exports = { Query, Mutation, types: {} };

const { userError } = require('./errors');

const MINUTE = 60 * 1000;

// Sliding window kept in memory: one Render instance, and losing the counters on a
// restart is acceptable. maxKeys bounds memory by forgetting the least recent keys.
class RateLimiter {
  constructor({ limit, windowMs, message, maxKeys = 10000 }) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.message = message;
    this.maxKeys = maxKeys;
    this.hits = new Map();
  }

  // Counts one attempt, or throws when the key is over its limit. Returns a function
  // that takes the attempt back. Counting up front, instead of after the work, stops
  // a burst of parallel requests from slipping through together.
  take(key) {
    const now = Date.now();
    const recent = (this.hits.get(key) || []).filter((time) => time > now - this.windowMs);
    if (recent.length >= this.limit) {
      throw userError(this.message, 'RATE_LIMITED');
    }

    recent.push(now);
    this.hits.delete(key);
    this.hits.set(key, recent);
    if (this.hits.size > this.maxKeys) {
      this.hits.delete(this.hits.keys().next().value);
    }

    return () => {
      const current = this.hits.get(key) || [];
      const index = current.indexOf(now);
      if (index !== -1) current.splice(index, 1);
      if (current.length === 0) this.hits.delete(key);
    };
  }

  reset() {
    this.hits.clear();
  }
}

const loginLimiter = new RateLimiter({
  limit: 10,
  windowMs: 15 * MINUTE,
  message: 'Too many failed sign-in attempts. Please wait a few minutes and try again.',
});

const registerLimiter = new RateLimiter({
  limit: 20,
  windowMs: 60 * MINUTE,
  message: 'Too many accounts were created from this connection. Please try again later.',
});

const orderLimiter = new RateLimiter({
  limit: 30,
  windowMs: 60 * MINUTE,
  message: 'Too many orders from this connection. Please wait a while, or call us to order.',
});

// Everything that asks Stripe about an order. Far above what a tracking page needs, as
// many customers can share one mobile network address.
const paymentLimiter = new RateLimiter({
  limit: 120,
  windowMs: MINUTE,
  message: 'Too many payment requests from this connection. Please wait a minute and try again.',
});

// Questions the website cannot answer by itself and passes on to the chatbot service.
const assistantLimiter = new RateLimiter({
  limit: 30,
  windowMs: 10 * MINUTE,
  message: 'That is a lot of questions at once. Please wait a few minutes, or call us.',
});

const limiters = [loginLimiter, registerLimiter, orderLimiter, paymentLimiter, assistantLimiter];

function resetRateLimits() {
  limiters.forEach((limiter) => limiter.reset());
}

module.exports = {
  RateLimiter,
  loginLimiter,
  registerLimiter,
  orderLimiter,
  paymentLimiter,
  assistantLimiter,
  resetRateLimits,
};

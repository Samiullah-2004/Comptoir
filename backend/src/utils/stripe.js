const Stripe = require('stripe');

// Created lazily so the server (and the test suite) can boot without a Stripe
// key — only card payments actually need it.
let stripe;

function cardPaymentsEnabled() {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

function getStripe() {
  if (!cardPaymentsEnabled()) {
    throw new Error('Payments are not configured on this server');
  }
  if (!stripe) {
    // A customer is waiting on these calls, so give up well before the 80s default.
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { timeout: 15000 });
  }
  return stripe;
}

module.exports = { getStripe, cardPaymentsEnabled };

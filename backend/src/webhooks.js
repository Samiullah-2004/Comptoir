const express = require('express');
const Stripe = require('stripe');
const { markPaid } = require('./services/payments');

const PAYMENT_EVENTS = [
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
];

function stripeWebhook({ prisma, io }) {
  return async (req, res) => {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) {
      return res.status(503).json({ error: 'Webhook is not configured' });
    }

    let event;
    try {
      event = Stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], secret);
    } catch (err) {
      console.warn('[webhook] rejected:', err.message);
      return res.status(400).json({ error: 'Invalid signature' });
    }

    try {
      if (PAYMENT_EVENTS.includes(event.type)) {
        const session = event.data.object;
        const orderId = session.metadata?.orderId;
        const order = orderId && (await prisma.order.findUnique({ where: { id: orderId } }));
        if (order) await markPaid({ prisma, io }, order, session);
        else console.warn(`[webhook] no order for session ${session.id}`);
      }
      return res.json({ received: true });
    } catch (err) {
      // Anything but a 2xx makes Stripe deliver the event again later.
      console.error('[webhook]', err.message);
      return res.status(500).json({ error: 'Could not process the event' });
    }
  };
}

// The signature covers the exact bytes Stripe sent, so this must be mounted before
// any JSON parser touches the body.
function mountWebhooks(app, deps) {
  app.post(
    '/webhooks/stripe',
    express.raw({ type: () => true, limit: '1mb' }),
    stripeWebhook(deps),
  );
}

module.exports = { mountWebhooks };

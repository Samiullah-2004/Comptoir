import { vi } from 'vitest';

const stripeError = (code, message) => Object.assign(new Error(message), { code });

// Checkout sessions behave as Stripe documents them: only an open one can be paid or
// expired.
export function createFakeStripe() {
  const sessions = new Map();

  const get = (id) => {
    const session = sessions.get(id);
    if (!session) throw stripeError('resource_missing', `No such session: ${id}`);
    return session;
  };

  return {
    sessions,
    pay(id) {
      Object.assign(get(id), { status: 'complete', payment_status: 'paid', url: null });
      return { ...get(id) };
    },
    checkout: {
      sessions: {
        create: vi.fn(async (params) => {
          const id = `cs_${sessions.size + 1}`;
          sessions.set(id, {
            id,
            url: `https://checkout.stripe.test/${id}`,
            status: 'open',
            payment_status: 'unpaid',
            metadata: params.metadata,
            currency: 'pkr',
            amount_total: params.line_items.reduce((sum, line) => sum + line.price_data.unit_amount * line.quantity, 0),
            created: Math.floor(Date.now() / 1000),
          });
          return { ...sessions.get(id) };
        }),
        // Newest first, and one page after the other without asking, as the real one.
        list: vi.fn(async function* ({ status, created }) {
          for (const session of [...sessions.values()].reverse()) {
            if (session.status === status && session.created >= created.gte) yield { ...session };
          }
        }),
        retrieve: vi.fn(async (id) => ({ ...get(id) })),
        expire: vi.fn(async (id) => {
          const session = get(id);
          if (session.status !== 'open') throw stripeError(undefined, 'Session is not open');
          session.status = 'expired';
          return { ...session };
        }),
      },
    },
  };
}

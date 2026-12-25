const { userError } = require('../utils/errors');
const { cleanText } = require('../utils/orderInput');
const { DELIVERY_FEE, TAX_RATE } = require('../utils/pricing');
const { cardPaymentsEnabled } = require('../utils/stripe');

const SETTINGS_ID = 1;
const DEFAULTS = {
  acceptingOrders: true,
  closedMessage: null,
  etaMinMinutes: 30,
  etaMaxMinutes: 45,
};

async function getSettings(prisma) {
  const saved = await prisma.storeSettings.findUnique({ where: { id: SETTINGS_ID } });
  return {
    ...(saved || DEFAULTS),
    deliveryFee: DELIVERY_FEE,
    taxRate: TAX_RATE,
    cardPaymentsEnabled: cardPaymentsEnabled(),
  };
}

async function assertAcceptingOrders(prisma) {
  const settings = await getSettings(prisma);
  if (!settings.acceptingOrders) {
    throw userError(
      settings.closedMessage || 'We are not taking orders right now. Please try again later.',
      'STORE_CLOSED',
    );
  }
}

async function updateSettings(prisma, { closedMessage, ...rest }) {
  // Only closedMessage can be empty; a null anywhere else means "leave it alone".
  const data = Object.fromEntries(
    Object.entries(rest).filter(([, value]) => value !== undefined && value !== null),
  );
  if (closedMessage !== undefined) {
    data.closedMessage = cleanText(closedMessage, 200, 'Closed message');
  }

  const { etaMinMinutes, etaMaxMinutes } = { ...(await getSettings(prisma)), ...data };
  if (etaMinMinutes < 1 || etaMaxMinutes > 240 || etaMinMinutes > etaMaxMinutes) {
    throw userError('Enter a waiting time between 1 and 240 minutes, shortest first');
  }

  await prisma.storeSettings.upsert({
    where: { id: SETTINGS_ID },
    create: { id: SETTINGS_ID, ...data },
    update: data,
  });
  return getSettings(prisma);
}

module.exports = { getSettings, assertAcceptingOrders, updateSettings };

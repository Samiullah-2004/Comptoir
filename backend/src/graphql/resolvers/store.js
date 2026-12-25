const realtime = require('../../realtime');
const { requireAdmin } = require('../../utils/access');
const { getSettings, updateSettings } = require('../../services/settings');
const { salesSummary } = require('../../services/sales');

const Query = {
  storeSettings: (_parent, _args, context) => getSettings(context.prisma),
  salesSummary: async (_parent, { days }, context) => {
    await requireAdmin(context);
    return salesSummary(context.prisma, days);
  },
};

const Mutation = {
  updateStoreSettings: async (_parent, args, context) => {
    await requireAdmin(context);
    const settings = await updateSettings(context.prisma, args);
    realtime.menuUpdated(context.io);
    return settings;
  },
};

module.exports = { Query, Mutation, types: {} };

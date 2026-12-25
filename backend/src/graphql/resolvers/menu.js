const realtime = require('../../realtime');
const { requireAdmin } = require('../../utils/access');
const { userError } = require('../../utils/errors');
const { cleanText } = require('../../utils/orderInput');
const { roundMoney } = require('../../utils/pricing');

const MAX_PRICE = 1000000;

function cleanName(name, label) {
  const cleaned = cleanText(name, 80, label);
  if (!cleaned) throw userError(`${label} cannot be empty`);
  return cleaned;
}

// Stripe rejects a whole checkout over one malformed image address, so it is checked
// when the dish is saved.
function cleanImageUrl(value) {
  const url = cleanText(value, 1000, 'Image address');
  if (url && (!/^https?:\/\//i.test(url) || !URL.canParse(url))) {
    throw userError('The image address must start with http:// or https://');
  }
  return url;
}

function assertSortOrder(sortOrder) {
  if (Math.abs(sortOrder) > 10000) throw userError('Sort order is out of range');
}

// Turns mutation arguments into columns. An argument that was left out is not
// touched. Some clients send null for those too, so null only clears the optional
// texts and is ignored for required columns.
async function menuItemData(prisma, { description, imageUrl, ...args }) {
  const data = Object.fromEntries(
    Object.entries(args).filter(([, value]) => value !== undefined && value !== null),
  );
  if (data.name !== undefined) data.name = cleanName(data.name, 'Item name');
  if (data.price !== undefined) data.price = roundMoney(data.price);
  if (data.price !== undefined && !(data.price > 0)) {
    throw userError('Price must be greater than zero');
  }
  if (data.price > MAX_PRICE) {
    throw userError('That price is too high');
  }
  if (data.spiceLevel !== undefined && (data.spiceLevel < 0 || data.spiceLevel > 3)) {
    throw userError('Spice level must be between 0 and 3');
  }
  if (description !== undefined) data.description = cleanText(description, 300, 'Description');
  if (imageUrl !== undefined) data.imageUrl = cleanImageUrl(imageUrl);
  if (data.categoryId !== undefined) {
    const category = await prisma.category.findUnique({ where: { id: data.categoryId } });
    if (!category) throw userError('Category not found', 'NOT_FOUND');
  }
  return data;
}

const Query = {
  categories: async (_parent, _args, context) => {
    return context.prisma.category.findMany({
      include: { menuItems: { orderBy: { name: 'asc' } } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  },
  menuItems: async (_parent, _args, context) => {
    return context.prisma.menuItem.findMany({
      include: { category: true },
      orderBy: { name: 'asc' },
    });
  },
};

const Mutation = {
  createCategory: async (_parent, { name }, context) => {
    await requireAdmin(context);
    const cleaned = cleanName(name, 'Category name');
    const { _max } = await context.prisma.category.aggregate({ _max: { sortOrder: true } });
    const category = await context.prisma.category.create({
      data: { name: cleaned, sortOrder: (_max.sortOrder ?? 0) + 1 },
      include: { menuItems: true },
    });
    realtime.menuUpdated(context.io);
    return category;
  },

  updateCategory: async (_parent, { id, name, sortOrder }, context) => {
    await requireAdmin(context);
    const data = {};
    if (name != null) data.name = cleanName(name, 'Category name');
    if (sortOrder != null) {
      assertSortOrder(sortOrder);
      data.sortOrder = sortOrder;
    }
    const category = await context.prisma.category.update({
      where: { id },
      data,
      include: { menuItems: { orderBy: { name: 'asc' } } },
    });
    realtime.menuUpdated(context.io);
    return category;
  },

  deleteCategory: async (_parent, { id }, context) => {
    await requireAdmin(context);
    const itemCount = await context.prisma.menuItem.count({ where: { categoryId: id } });
    if (itemCount > 0) {
      throw userError('Cannot delete a category that still has menu items');
    }
    await context.prisma.category.delete({ where: { id } });
    realtime.menuUpdated(context.io);
    return true;
  },

  createMenuItem: async (_parent, args, context) => {
    await requireAdmin(context);
    const menuItem = await context.prisma.menuItem.create({
      data: await menuItemData(context.prisma, args),
      include: { category: true },
    });
    realtime.menuUpdated(context.io);
    return menuItem;
  },

  updateMenuItem: async (_parent, { id, ...updates }, context) => {
    await requireAdmin(context);
    const menuItem = await context.prisma.menuItem.update({
      where: { id },
      data: await menuItemData(context.prisma, updates),
      include: { category: true },
    });
    realtime.menuUpdated(context.io);
    return menuItem;
  },

  deleteMenuItem: async (_parent, { id }, context) => {
    await requireAdmin(context);
    const orderCount = await context.prisma.orderItem.count({ where: { menuItemId: id } });
    if (orderCount > 0) {
      throw userError(
        'This item appears in past orders. Mark it unavailable instead of deleting it.',
      );
    }
    await context.prisma.menuItem.delete({ where: { id } });
    realtime.menuUpdated(context.io);
    return true;
  },
};

// Many categories can ask for their dishes in the same moment. Waits for all of them,
// then loads the dishes with one query. Not kept afterwards: a later mutation in the same
// request may change the menu.
async function loadMenuItems(context, categoryId) {
  if (!context.menuItemsBatch) {
    const ids = new Set();
    const load = async () => {
      await new Promise((resolve) => setImmediate(resolve));
      context.menuItemsBatch = null;
      return context.prisma.menuItem.findMany({
        where: { categoryId: { in: [...ids] } },
        orderBy: { name: 'asc' },
      });
    };
    context.menuItemsBatch = { ids, loaded: load() };
  }
  context.menuItemsBatch.ids.add(categoryId);
  const menuItems = await context.menuItemsBatch.loaded;
  return menuItems.filter((menuItem) => menuItem.categoryId === categoryId);
}

const types = {
  Category: {
    menuItems: async (category, _args, context) => {
      const menuItems = category.menuItems ?? (await loadMenuItems(context, category.id));
      // Hand each dish its category so that MenuItem.category needs no query per dish.
      return menuItems.map((menuItem) => ({ ...menuItem, category }));
    },
  },
  MenuItem: {
    category: (menuItem, _args, { prisma }) =>
      menuItem.category ?? prisma.category.findUnique({ where: { id: menuItem.categoryId } }),
  },
};

module.exports = { Query, Mutation, types };

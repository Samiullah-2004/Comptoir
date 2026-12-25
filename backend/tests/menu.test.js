import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createContext, load, ADMIN, ZINGER } from './helpers/context.js';

const { Mutation, Query, MenuItem, Category } = load('graphql/resolvers');

let context;
beforeEach(() => {
  context = createContext({ as: ADMIN.id });
});

const update = (args) => Mutation.updateMenuItem(null, { id: ZINGER.id, ...args }, context);

describe('menu management', () => {
  it('creates a dish with all its details and tells every browser', async () => {
    const dish = await Mutation.createMenuItem(
      null,
      { name: ' Dal ', price: 300, categoryId: 'cat-1', description: ' Slow cooked ', spiceLevel: 1, vegetarian: true, featured: true },
      context,
    );
    expect(dish).toMatchObject({ name: 'Dal', description: 'Slow cooked', spiceLevel: 1, vegetarian: true, featured: true });
    expect(context.io.sent).toEqual([{ room: '*', event: 'menuUpdated', payload: {} }]);
  });

  it('only changes what was sent', async () => {
    await update({ description: 'Crunchy', spiceLevel: 2 });
    const dish = await update({ available: false, name: null, price: null, spiceLevel: null });
    expect(dish).toMatchObject({ name: ZINGER.name, price: 650, spiceLevel: 2, description: 'Crunchy', available: false });
    expect((await update({ description: '' })).description).toBeNull();
  });

  it.each([
    [{ name: '  ' }, 'Item name cannot be empty'],
    [{ price: 0 }, 'greater than zero'],
    [{ price: 0.004 }, 'greater than zero'],
    [{ price: -5 }, 'greater than zero'],
    [{ spiceLevel: 4 }, 'between 0 and 3'],
    [{ spiceLevel: -1 }, 'between 0 and 3'],
    [{ description: 'x'.repeat(301) }, 'Description is too long'],
    [{ imageUrl: 'javascript:alert(1)' }, 'image address'],
    [{ categoryId: 'nope' }, 'Category not found'],
  ])('rejects %o', async (args, message) => {
    await expect(update(args)).rejects.toThrow(message);
    expect(context.io.sent).toEqual([]);
  });

  it('stores a price in whole paisa, as Stripe charges it', async () => {
    expect((await update({ price: 99.999 })).price).toBe(100);
    expect((await update({ price: 99.99 })).price).toBe(99.99);
  });

  it('puts a new category last, and can rename and reorder it', async () => {
    const category = await Mutation.createCategory(null, { name: 'Desserts' }, context);
    expect(category.sortOrder).toBe(2);
    const changed = await Mutation.updateCategory(null, { id: category.id, name: 'Sweets', sortOrder: 0 }, context);
    expect(changed).toMatchObject({ name: 'Sweets', sortOrder: 0 });
    expect(context.io.named('menuUpdated')).toHaveLength(2);
  });

  it('keeps categories that hold dishes and dishes that were ordered', async () => {
    await expect(Mutation.deleteCategory(null, { id: 'cat-1' }, context)).rejects.toThrow('still has menu items');
    await context.prisma.orderItem.create({ data: { menuItemId: ZINGER.id } });
    await expect(Mutation.deleteMenuItem(null, { id: ZINGER.id }, context)).rejects.toThrow('past orders');
    expect(await Mutation.deleteMenuItem(null, { id: 'item-2' }, context)).toBe(true);
  });

  it('resolves nested fields when the parent was loaded without them', async () => {
    expect((await MenuItem.category({ categoryId: 'cat-1' }, {}, context)).name).toBe('Burgers');
    expect(await Category.menuItems({ id: 'cat-1' }, {}, context)).toHaveLength(3);
  });
});

describe('nested menu queries', () => {
  it('loads the dishes of many categories with one query, and hands them their category', async () => {
    const findMany = vi.spyOn(context.prisma.menuItem, 'findMany');
    const categories = [{ id: 'cat-1', name: 'Burgers' }, { id: 'cat-1' }, { id: 'empty' }];
    const [burgers, , none] = await Promise.all(categories.map((c) => Category.menuItems(c, {}, context)));
    expect(burgers).toHaveLength(3);
    expect(burgers[0].category).toBe(categories[0]);
    expect(none).toEqual([]);
    expect(findMany).toHaveBeenCalledTimes(1);

    // Later in the same request the menu may have changed, so it is read again.
    await Category.menuItems(categories[0], {}, context);
    expect(findMany).toHaveBeenCalledTimes(2);
  });
});

describe('store settings', () => {
  const save = (args) => Mutation.updateStoreSettings(null, args, context);

  it('has sensible defaults before anything is saved', async () => {
    expect(await Query.storeSettings(null, {}, context)).toEqual({
      acceptingOrders: true,
      closedMessage: null,
      etaMinMinutes: 30,
      etaMaxMinutes: 45,
      deliveryFee: 150,
      taxRate: 0.05,
      cardPaymentsEnabled: true,
    });
  });

  it('changes only what was sent and tells every browser', async () => {
    await save({ etaMinMinutes: 20, closedMessage: 'Back at 6' });
    expect(await save({ acceptingOrders: false })).toMatchObject({
      acceptingOrders: false, closedMessage: 'Back at 6', etaMinMinutes: 20, etaMaxMinutes: 45,
    });
    expect((await save({ closedMessage: '' })).closedMessage).toBeNull();
    expect(context.io.named('menuUpdated')).toHaveLength(3);
  });

  it('rejects a waiting time that makes no sense', async () => {
    await expect(save({ etaMinMinutes: 50 })).rejects.toThrow('shortest first');
    await expect(save({ etaMinMinutes: 0 })).rejects.toThrow('between 1 and 240');
    await expect(save({ etaMaxMinutes: 500 })).rejects.toThrow('between 1 and 240');
  });
});

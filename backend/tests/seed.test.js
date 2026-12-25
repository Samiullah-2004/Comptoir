import { describe, it, expect, beforeEach } from 'vitest';
import { load } from './helpers/context.js';

const { seed } = load('../prisma/seed.js');
const { categories } = load('../prisma/menu-data.js');

let rows;
let orders;
let deleted;
beforeEach(() => {
  rows = [];
  orders = 0;
  deleted = [];
});

function database() {
  const remover = (name) => ({ deleteMany: async () => deleted.push(name) });
  return {
    orderItem: remover('orderItem'),
    orderStatusHistory: remover('orderStatusHistory'),
    order: { ...remover('order'), count: async () => orders },
    menuItem: remover('menuItem'),
    category: { ...remover('category'), count: async () => rows.length, create: async ({ data }) => rows.push(data) },
  };
}

describe('db:seed', () => {
  it('loads the menu into an empty database, also with --if-empty', async () => {
    await seed(database(), ['--if-empty']);
    expect(rows).toHaveLength(categories.length);
  });

  it('leaves a customised menu alone with --if-empty', async () => {
    rows = [{ name: 'My own category' }];
    for (const count of [0, 5]) {
      orders = count;
      await seed(database(), ['--if-empty']);
    }
    expect(rows).toEqual([{ name: 'My own category' }]);
    expect(deleted).toEqual([]);
  });

  it('replaces the menu without it, unless there are orders', async () => {
    await seed(database(), []);
    expect(deleted).toContain('category');
    orders = 5;
    deleted = [];
    await expect(seed(database(), [])).rejects.toThrow('holds 5 orders');
    expect(deleted).toEqual([]);
    await seed(database(), ['--force']);
    expect(deleted).toContain('order');
  });
});

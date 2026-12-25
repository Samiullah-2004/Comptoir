import { describe, it, expect, vi } from 'vitest';
import { load } from './helpers/context.js';

const { salesWindows, salesSummary } = load('services/sales.js');
const { toLocal, fromLocal } = load('utils/time.js');

const iso = (window) => [window.from.toISOString(), window.to.toISOString()];

describe('salesWindows', () => {
  it('starts "today" at midnight in Karachi, not UTC', () => {
    // 01:30 on 10 March in Karachi is still 9 March in UTC.
    const now = new Date('2026-03-09T20:30:00.500Z');
    const { current, previous, dates } = salesWindows(1, now, 'Asia/Karachi');
    expect(iso(current)).toEqual(['2026-03-09T19:00:00.000Z', '2026-03-09T20:30:00.500Z']);
    expect(iso(previous)).toEqual(['2026-03-08T19:00:00.000Z', '2026-03-08T20:30:00.500Z']);
    expect(dates).toEqual(['2026-03-10']);
  });

  it('covers N calendar days, and the same length before it up to the same time', () => {
    const now = new Date('2026-03-03T09:00:00.000Z'); // 14:00 in Karachi
    const { current, previous, dates } = salesWindows(7, now, 'Asia/Karachi');
    expect(iso(current)).toEqual(['2026-02-24T19:00:00.000Z', '2026-03-03T09:00:00.000Z']);
    expect(iso(previous)).toEqual(['2026-02-17T19:00:00.000Z', '2026-02-24T09:00:00.000Z']);
    expect(dates).toHaveLength(7);
    expect([dates[0], dates[6]]).toEqual(['2026-02-25', '2026-03-03']);
  });

  it('keeps the wall clock right across a daylight saving change', () => {
    // London moved from UTC+0 to UTC+1 on 29 March 2026.
    const { current, previous } = salesWindows(1, new Date('2026-03-29T11:00:00Z'), 'Europe/London');
    expect(iso(current)).toEqual(['2026-03-29T00:00:00.000Z', '2026-03-29T11:00:00.000Z']);
    expect(iso(previous)).toEqual(['2026-03-28T00:00:00.000Z', '2026-03-28T12:00:00.000Z']);
  });

  it('converts to local time and back', () => {
    const date = new Date('2026-07-01T22:15:30.123Z');
    for (const zone of ['Asia/Karachi', 'America/New_York', 'Asia/Kathmandu', 'UTC']) {
      expect(fromLocal(toLocal(date, zone), zone)).toEqual(date);
    }
  });
});

describe('salesSummary', () => {
  const now = new Date('2026-03-03T09:00:00.000Z');

  // Answers each raw query by what it selects; the SQL itself is checked against Postgres.
  function fakeDb({ buckets = [], dishes = [], prep = [null, null] } = {}) {
    const minutes = [...prep];
    return {
      $queryRaw: vi.fn(async (strings) => {
        const sql = strings.join('?');
        if (sql.includes('to_char')) return buckets;
        if (sql.includes('LIMIT')) return dishes;
        return [{ minutes: minutes.shift() }];
      }),
      order: {
        aggregate: vi.fn(async ({ where }) =>
          where.status === 'CANCELLED'
            ? { _count: 2, _sum: { total: 900 } }
            : { _count: 4, _sum: { total: 2000 } },
        ),
      },
      menuItem: { findMany: vi.fn(async () => [{ id: 'unsold' }]) },
    };
  }

  it('fills in every hour and day', async () => {
    const summary = await salesSummary(
      fakeDb({
        buckets: [
          { date: '2026-03-02', hour: 20, orders: 2, sales: 1000 },
          { date: '2026-03-03', hour: 13, orders: 1, sales: 500.5 },
          { date: '2026-03-03', hour: 20, orders: 1, sales: 300 },
        ],
        prep: [14.26, null],
      }),
      3,
      now,
    );
    expect(summary.current).toEqual({ sales: 1800.5, orders: 4, averageOrder: 450.13, averagePrepMinutes: 14.3 });
    expect(summary.previous).toEqual({ sales: 2000, orders: 4, averageOrder: 500, averagePrepMinutes: null });
    expect(summary.byDay).toEqual([
      { date: '2026-03-01', sales: 0, orders: 0 },
      { date: '2026-03-02', sales: 1000, orders: 2 },
      { date: '2026-03-03', sales: 800.5, orders: 2 },
    ]);
    expect(summary.byHour).toHaveLength(24);
    expect(summary.byHour[20]).toEqual({ hour: 20, sales: 1300, orders: 3 });
    expect(summary.byHour[3]).toEqual({ hour: 3, sales: 0, orders: 0 });
    expect(summary).toMatchObject({ cancelledCount: 2, cancelledValue: 900 });
  });

  it('counts by when the kitchen got the order, without cancelled ones', async () => {
    const db = fakeDb();
    await salesSummary(db, 7, now);
    const { where } = db.order.aggregate.mock.calls[0][0];
    expect(where.status.in).not.toContain('CANCELLED');
    expect(where.placedAt).toEqual({
      gte: new Date('2026-02-17T19:00:00.000Z'),
      lte: new Date('2026-02-24T09:00:00.000Z'),
    });
  });

  it('survives a period without orders', async () => {
    const db = fakeDb();
    db.order.aggregate.mockResolvedValue({ _count: 0, _sum: { total: null } });
    const summary = await salesSummary(db, 1, now);
    expect(summary.current).toEqual({ sales: 0, orders: 0, averageOrder: 0, averagePrepMinutes: null });
    expect(summary.previous.averageOrder).toBe(0);
    expect(summary.cancelledValue).toBe(0);
  });

  it.each([0, 91, -1])('rejects %i days', async (days) => {
    await expect(salesSummary(fakeDb(), days, now)).rejects.toThrow('between 1 and 90 days');
  });
});

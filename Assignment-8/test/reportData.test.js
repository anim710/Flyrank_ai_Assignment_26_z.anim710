import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { getReportData } from '../src/reportData.js';

const today = new Date().toISOString().slice(0, 10);

function dbWith(rows) {
  const db = openDb(':memory:');
  const insert = db.prepare('INSERT INTO orders (customer, product, amount, created_at) VALUES (?, ?, ?, ?)');
  for (const r of rows) insert.run(...r);
  return db;
}

test('aggregates totals, top products and recent days', () => {
  const db = dbWith([
    ['A', 'Mug', 10, today],
    ['B', 'Mug', 15, today],
    ['C', 'Grinder', 100, today],
    ['D', 'Tea', 5, '2000-01-01'], // old: counted in totals, not in the last-7-days breakdown
  ]);

  const data = getReportData(db);

  assert.equal(data.totalOrders, 4);
  assert.equal(data.totalRevenue, 130);
  assert.deepEqual(data.topProducts.map((p) => [p.product, p.revenue]), [['Grinder', 100], ['Mug', 25], ['Tea', 5]]);
  assert.deepEqual(data.ordersPerDay.map((d) => ({ ...d })), [{ day: today, orders: 3, revenue: 125 }]);
});

test('empty table gives zero totals, not null', () => {
  const data = getReportData(dbWith([]));
  assert.equal(data.totalOrders, 0);
  assert.equal(data.totalRevenue, 0);
});

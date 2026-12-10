import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]);
const money = (n) => `€${Number(n).toLocaleString('en-US')}`;
const rows = (items, cells) => items.map((it) => `<tr>${cells(it).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');

export function buildHtml(data, orders, date = new Date().toISOString().slice(0, 10)) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Sales report ${esc(date)}</title>
<style>
  body { font-family: system-ui, sans-serif; color: #1f2933; margin: 0; }
  h1 { margin: 0 0 4px; color: #0b6e4f; }
  .muted { color: #6b7280; margin: 0 0 24px; }
  .totals { display: flex; gap: 16px; margin-bottom: 24px; }
  .card { flex: 1; border: 1px solid #d1d5db; border-radius: 8px; padding: 12px 16px; }
  .card b { display: block; font-size: 28px; color: #0b6e4f; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 12px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #e5e7eb; }
  th { background: #0b6e4f; color: #fff; }
  td:last-child, th:last-child { text-align: right; }
  /* the page-break fix: never slice a row, repeat the header on every page */
  tr { break-inside: avoid; }
  thead { display: table-header-group; }
  h2 { break-after: avoid; }
</style></head>
<body>
  <h1>Sales report</h1>
  <p class="muted">Generated ${esc(date)}</p>
  <div class="totals">
    <div class="card">Total orders <b>${esc(data.totalOrders)}</b></div>
    <div class="card">Total revenue <b>${esc(money(data.totalRevenue))}</b></div>
  </div>
  <h2>Top 5 products by revenue</h2>
  <table><thead><tr><th>Product</th><th>Orders</th><th>Revenue</th></tr></thead>
  <tbody>${rows(data.topProducts, (p) => [p.product, p.orders, money(p.revenue)])}</tbody></table>
  <h2>Orders per day — last 7 days</h2>
  <table><thead><tr><th>Day</th><th>Orders</th><th>Revenue</th></tr></thead>
  <tbody>${rows(data.ordersPerDay, (d) => [d.day, d.orders, money(d.revenue)])}</tbody></table>
  <h2>All orders</h2>
  <table><thead><tr><th>#</th><th>Date</th><th>Customer</th><th>Product</th><th>Amount</th></tr></thead>
  <tbody>${rows(orders, (o) => [o.id, o.created_at, o.customer, o.product, money(o.amount)])}</tbody></table>
</body></html>`;
}

export async function renderPdf(html, outPath) {
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html);
    await page.pdf({
      path: outPath,
      format: 'A4',
      printBackground: true,
      margin: { top: '15mm', bottom: '15mm', left: '12mm', right: '12mm' },
    });
  } finally {
    await browser.close();
  }
}

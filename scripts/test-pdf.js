import path from 'node:path';
import { openDb, ROOT } from '../src/db.js';
import { getReportData, getAllOrders } from '../src/reportData.js';
import { buildHtml, renderPdf } from '../src/render.js';

const db = openDb();
const out = path.join(ROOT, 'reports', 'test.pdf');
await renderPdf(buildHtml(getReportData(db), getAllOrders(db)), out);
console.log(`wrote ${out}`);

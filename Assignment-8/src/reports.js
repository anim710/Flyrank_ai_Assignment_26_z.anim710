import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { getReportData, getAllOrders } from './reportData.js';
import { buildHtml, renderPdf } from './render.js';

export const fileLink = (id) => `/reports/${id}/file`;

export function findReport(db, id) {
  return db.prepare('SELECT id, path, created_at FROM reports WHERE id = ?').get(id);
}

export function findTodaysReport(db) {
  return db.prepare(`
    SELECT id, path, created_at FROM reports
    WHERE date(created_at) = date('now')
    ORDER BY id DESC LIMIT 1`).get();
}

// Query -> render -> store. baseDir holds the reports/ folder; the DB stores paths relative to it.
export async function generateReport(db, baseDir) {
  const tmp = path.join(baseDir, 'reports', `.tmp-${randomUUID()}.pdf`);
  await renderPdf(buildHtml(getReportData(db), getAllOrders(db)), tmp);

  // Synchronous from here on: the row and the file appear together or not at all.
  db.exec('BEGIN');
  try {
    const { id } = db.prepare('INSERT INTO reports (path, created_at) VALUES (?, ?) RETURNING id')
      .get('', new Date().toISOString());
    const rel = `reports/${id}.pdf`;
    db.prepare('UPDATE reports SET path = ? WHERE id = ?').run(rel, id);
    fs.renameSync(tmp, path.join(baseDir, rel));
    db.exec('COMMIT');
    return findReport(db, id);
  } catch (err) {
    db.exec('ROLLBACK');
    fs.rmSync(tmp, { force: true });
    throw err;
  }
}

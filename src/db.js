import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '..');

export function openDb(file = path.join(ROOT, 'report.db')) {
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id         INTEGER PRIMARY KEY,
      customer   TEXT    NOT NULL,
      product    TEXT    NOT NULL,
      amount     INTEGER NOT NULL CHECK (amount > 0), -- whole currency units, no float money
      created_at TEXT    NOT NULL                     -- YYYY-MM-DD (UTC)
    );
    CREATE TABLE IF NOT EXISTS reports (
      id         INTEGER PRIMARY KEY,
      path       TEXT    NOT NULL, -- relative to the project root, e.g. reports/7.pdf
      created_at TEXT    NOT NULL  -- ISO-8601 UTC
    );
  `);
  return db;
}

import express from 'express';
import path from 'node:path';
import { ROOT } from './db.js';
import { findReport, findTodaysReport, generateReport, fileLink } from './reports.js';

const problem = (res, status, title) =>
  res.status(status).type('application/problem+json').json({ type: 'about:blank', title, status });

const isValidBody = (b) =>
  b !== null && typeof b === 'object' && !Array.isArray(b) &&
  Object.keys(b).every((k) => k === 'force') &&
  (b.force === undefined || typeof b.force === 'boolean');

export function createApp({ db, baseDir = ROOT }) {
  const app = express();
  app.use(express.json());

  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  // shortcut: in-process lock, only dedupes within one server process; use a DB unique key per day if scaled out.
  let inFlight = null;

  app.post('/reports', async (req, res) => {
    const body = req.body ?? {};
    if (!isValidBody(body)) return problem(res, 400, 'Body must be empty or { "force": boolean }');
    const reply = (status, { id }) => res.status(status).json({ id, file: fileLink(id) });

    if (!body.force) {
      const existing = findTodaysReport(db) ?? (inFlight && (await inFlight));
      if (existing) return reply(200, existing);
    }

    // At most one Chromium render at a time, even for forced requests.
    while (inFlight) await inFlight.catch(() => {});
    const run = (inFlight = generateReport(db, baseDir));
    try {
      reply(201, await run);
    } finally {
      if (inFlight === run) inFlight = null;
    }
  });

  // Look up the :id row once for both GET routes; anything that isn't a known id is a 404.
  app.param('id', (req, res, next, id) => {
    req.report = /^\d+$/.test(id) ? findReport(db, Number(id)) : undefined;
    if (!req.report) return problem(res, 404, 'Report not found');
    next();
  });

  app.get('/reports/:id', (req, res) => {
    const { id, created_at } = req.report;
    res.json({ id, created_at, file: fileLink(id) });
  });

  app.get('/reports/:id/file', (req, res) => {
    res.sendFile(path.join(baseDir, req.report.path));
  });

  app.use((err, req, res, next) => {
    if (err.status && err.status < 500) return problem(res, err.status, err.message);
    console.error(err);
    problem(res, 500, 'Internal Server Error');
  });

  return app;
}

import express from 'express';
import path from 'node:path';
import { ROOT } from './db.js';
import { findReport, generateReport, fileLink } from './reports.js';

const problem = (res, status, title) =>
  res.status(status).type('application/problem+json').json({ type: 'about:blank', title, status });

export function createApp({ db, baseDir = ROOT }) {
  const app = express();
  app.use(express.json());

  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  app.post('/reports', async (req, res) => {
    const report = await generateReport(db, baseDir);
    res.status(201).json({ id: report.id, file: fileLink(report.id) });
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

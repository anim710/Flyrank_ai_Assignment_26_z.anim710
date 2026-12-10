import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';

let server, base, baseDir;

before(async () => {
  baseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'a8-'));
  const db = openDb(':memory:');
  seed(db, 120);
  server = createApp({ db, baseDir }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
});

after(() => {
  server.close();
  fs.rmSync(baseDir, { recursive: true, force: true });
});

const post = (body) => fetch(`${base}/reports`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: body && JSON.stringify(body),
});
const pdfCount = () => fs.readdirSync(path.join(baseDir, 'reports')).filter((f) => /^\d+\.pdf$/.test(f)).length;

test('POST /reports generates a PDF served by link', async () => {
  const res = await post();
  assert.equal(res.status, 201);
  const { id, file } = await res.json();
  assert.equal(file, `/reports/${id}/file`);

  const meta = await (await fetch(`${base}/reports/${id}`)).json();
  assert.equal(meta.file, file);

  const pdf = await fetch(base + file);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
});

test('unknown or malformed report id is 404', async () => {
  for (const id of ['999999', 'abc', '1.5']) {
    assert.equal((await fetch(`${base}/reports/${id}`)).status, 404);
    assert.equal((await fetch(`${base}/reports/${id}/file`)).status, 404);
  }
});

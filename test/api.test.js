import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';

// Fresh in-memory DB + temp reports dir + server per test, torn down by t.after.
async function startApp(t) {
  const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'a8-'));
  const db = openDb(':memory:');
  seed(db, 120);
  const server = createApp({ db, baseDir }).listen(0);
  await new Promise((r) => server.once('listening', r));
  t.after(() => {
    server.close();
    fs.rmSync(baseDir, { recursive: true, force: true });
  });
  const base = `http://localhost:${server.address().port}`;
  return {
    base,
    post: (body) => fetch(`${base}/reports`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    }),
    pdfCount: () => fs.readdirSync(path.join(baseDir, 'reports')).filter((f) => /^\d+\.pdf$/.test(f)).length,
  };
}

test('POST /reports generates a PDF served by link', async (t) => {
  const { base, post } = await startApp(t);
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

test('unknown or malformed report id is 404', async (t) => {
  const { base } = await startApp(t);
  for (const id of ['999999', 'abc', '1.5']) {
    assert.equal((await fetch(`${base}/reports/${id}`)).status, 404);
    assert.equal((await fetch(`${base}/reports/${id}/file`)).status, 404);
  }
});

test('two rapid POSTs on the same day make one report', async (t) => {
  const { post, pdfCount } = await startApp(t);
  const [a, b] = await Promise.all([post(), post()]);
  const [ja, jb] = [await a.json(), await b.json()];

  assert.equal(ja.id, jb.id);
  assert.deepEqual([a.status, b.status].sort(), [200, 201]);
  assert.equal(pdfCount(), 1);

  const again = await post();
  assert.equal(again.status, 200);
  assert.equal((await again.json()).id, ja.id);
  assert.equal(pdfCount(), 1);
});

test('force: true always generates a new report', async (t) => {
  const { post, pdfCount } = await startApp(t);
  const first = await (await post()).json();
  const forced = await post({ force: true });
  assert.equal(forced.status, 201);
  assert.notEqual((await forced.json()).id, first.id);
  assert.equal(pdfCount(), 2);
});

test('invalid body is rejected with 400', async (t) => {
  const { post } = await startApp(t);
  for (const body of [{ force: 'yes' }, { forse: true }, [true]]) {
    assert.equal((await post(body)).status, 400, JSON.stringify(body));
  }
});

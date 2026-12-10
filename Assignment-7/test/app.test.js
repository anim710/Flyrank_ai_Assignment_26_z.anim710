import { test, before, after, mock } from "node:test";
import assert from "node:assert/strict";
import { app } from "../src/app.js";
import { inngest } from "../src/inngest.js";

let server;
let base;
const sent = [];

const postReport = (body) =>
  fetch(`${base}/reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

before(async () => {
  // Tests must not reach a real Inngest server: capture events instead.
  mock.method(inngest, "send", async (event) => {
    sent.push(event);
    return { ids: ["test"] };
  });
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://localhost:${server.address().port}`;
});

after(() => server.close());

test("GET /health returns 200 and status ok", async () => {
  const res = await fetch(`${base}/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: "ok" });
});

test("POST /reports answers 202 pending and sends report/requested", async () => {
  sent.length = 0;
  const res = await postReport({ topic: "cats" });
  assert.equal(res.status, 202);
  const body = await res.json();
  assert.equal(body.status, "pending");
  assert.equal(typeof body.id, "string");
  assert.deepEqual(sent, [{ name: "report/requested", data: { id: body.id, topic: "cats" } }]);

  const poll = await fetch(`${base}/reports/${body.id}`);
  assert.equal(poll.status, 200);
  assert.deepEqual(await poll.json(), { id: body.id, topic: "cats", status: "pending" });
});

test("GET /reports/:id returns 404 for an unknown id", async () => {
  const res = await fetch(`${base}/reports/does-not-exist`);
  assert.equal(res.status, 404);
});

for (const [label, body] of [
  ["missing", {}],
  ["blank", { topic: "   " }],
  ["not a string", { topic: 42 }],
]) {
  test(`POST /reports with ${label} topic returns 400 and sends no event`, async () => {
    sent.length = 0;
    const res = await postReport(body);
    assert.equal(res.status, 400);
    assert.equal(sent.length, 0);
  });
}

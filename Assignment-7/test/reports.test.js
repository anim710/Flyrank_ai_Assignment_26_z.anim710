import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { reports, completeReport, failReport, countByStatus } from "../src/reports.js";

beforeEach(() => {
  reports.clear();
  reports.set("r1", { id: "r1", topic: "cats", status: "pending" });
});

test("completeReport marks a pending report done", () => {
  assert.equal(completeReport("r1", "the result"), true);
  const r = reports.get("r1");
  assert.equal(r.status, "done");
  assert.equal(r.result, "the result");
});

test("completeReport is idempotent: a second run does not rebuild", () => {
  completeReport("r1", "first");
  assert.equal(completeReport("r1", "second"), false);
  assert.equal(reports.get("r1").result, "first");
});

test("completeReport ignores ids that were never accepted", () => {
  assert.equal(completeReport("forged", "x"), false);
  assert.equal(reports.has("forged"), false);
});

test("failReport marks a pending report failed, and ignores unknown ids", () => {
  failReport("r1", "boom");
  assert.deepEqual(reports.get("r1"), { id: "r1", topic: "cats", status: "failed", error: "boom" });
  failReport("forged", "boom");
  assert.equal(reports.has("forged"), false);
});

test("countByStatus counts pending, done and failed reports", () => {
  reports.set("r2", { id: "r2", topic: "dogs", status: "pending" });
  reports.set("r3", { id: "r3", topic: "fail", status: "failed" });
  completeReport("r1", "x");
  assert.deepEqual(countByStatus(), { pending: 1, done: 1, failed: 1 });
});

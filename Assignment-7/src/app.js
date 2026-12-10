import { randomUUID } from "node:crypto";
import express from "express";
import { serve } from "inngest/express";
import { inngest, functions } from "./inngest.js";
import { reports } from "./reports.js";

export const app = express();
app.use(express.json());
app.use("/api/inngest", serve({ client: inngest, functions }));

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.post("/reports", async (req, res) => {
  const topic = req.body?.topic;
  // Bad input is rejected at the door: retrying would never fix it.
  if (typeof topic !== "string" || topic.trim() === "") {
    return res.status(400).json({ error: "topic is required and must be a non-empty string" });
  }
  const id = randomUUID();
  reports.set(id, { id, topic, status: "pending" });
  try {
    await inngest.send({ name: "report/requested", data: { id, topic } });
  } catch (err) {
    // No job was queued, so don't leave a report that will stay pending forever.
    reports.delete(id);
    throw err;
  }
  res.status(202).json({ id, status: "pending" });
});

app.get("/reports/:id", (req, res) => {
  const report = reports.get(req.params.id);
  if (!report) return res.status(404).json({ error: "Report not found" });
  res.json(report);
});

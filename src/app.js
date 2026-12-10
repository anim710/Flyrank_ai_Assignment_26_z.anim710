import express from "express";
import { serve } from "inngest/express";
import { inngest, functions } from "./inngest.js";

export const app = express();
app.use(express.json());
app.use("/api/inngest", serve({ client: inngest, functions }));

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

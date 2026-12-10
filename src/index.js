import { app } from "./app.js";

const PORT = Number(process.env.PORT ?? 3000);

// Fail closed: outside dev mode, /api/inngest must verify request signatures.
if (process.env.INNGEST_DEV !== "1" && !process.env.INNGEST_SIGNING_KEY) {
  throw new Error("INNGEST_SIGNING_KEY is required unless INNGEST_DEV=1 (local Dev Server).");
}

app.listen(PORT, () => {
  console.log(`report-api listening on http://localhost:${PORT}`);
});

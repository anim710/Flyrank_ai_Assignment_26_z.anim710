import { app } from "./app.js";

const PORT = Number(process.env.PORT ?? 3000);

// Fail closed: outside local dev mode, /api/inngest must verify request signatures.
const devMode = process.env.INNGEST_DEV === "1";
if (devMode && process.env.NODE_ENV === "production") {
  throw new Error("INNGEST_DEV=1 turns off request signing and is not allowed with NODE_ENV=production.");
}
if (!devMode && !process.env.INNGEST_SIGNING_KEY) {
  throw new Error("INNGEST_SIGNING_KEY is required unless INNGEST_DEV=1 (local Dev Server).");
}

app.listen(PORT, () => {
  console.log(`report-api listening on http://localhost:${PORT}`);
});

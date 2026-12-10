import { inngest } from "@/inngest/client";
import { RUN_EVENT } from "@/inngest/functions";
import { problem } from "@/lib/problem";
import { runStore } from "@/lib/run-store";
import { runRequestSchema, validateWorkflow } from "@/lib/workflow";

export async function POST(req: Request): Promise<Response> {
  // Requiring JSON forces a CORS preflight, so another site cannot start (and bill) runs
  // with a "simple" text/plain or form request.
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return problem(415, "Unsupported media type", "Send the request body as application/json.");
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return problem(400, "Invalid JSON", "The request body must be JSON.");
  }

  const parsed = runRequestSchema.safeParse(body);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ");
    return problem(422, "Invalid workflow", detail);
  }
  const problems = validateWorkflow(parsed.data.workflow);
  if (problems.length > 0) return problem(422, "Invalid workflow", problems.join(" "));

  const runId = crypto.randomUUID();
  runStore.create(runId);
  try {
    await inngest.send({ name: RUN_EVENT, data: { runId, ...parsed.data } });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    runStore.failed(runId, `Could not reach Inngest: ${message}`);
    console.error(JSON.stringify({ level: "error", msg: "inngest.send failed", runId, error: message }));
    return problem(503, "Workflow engine unavailable", "Could not reach Inngest. Is `npm run dev:inngest` running?");
  }
  return Response.json({ runId }, { status: 202, headers: { location: `/api/v1/runs/${runId}` } });
}

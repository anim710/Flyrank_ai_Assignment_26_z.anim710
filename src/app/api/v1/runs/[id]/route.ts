import { problem } from "@/lib/problem";
import { runStore } from "@/lib/run-store";

export async function GET(_req: Request, ctx: RouteContext<"/api/v1/runs/[id]">): Promise<Response> {
  const { id } = await ctx.params;
  const run = runStore.get(id);
  if (!run) return problem(404, "Run not found", "The run does not exist, or the server restarted since it started.");
  return Response.json(run, { headers: { "cache-control": "no-store" } });
}

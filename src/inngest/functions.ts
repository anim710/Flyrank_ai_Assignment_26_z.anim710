import { NonRetriableError } from "inngest";
import { z } from "zod";
import { askYesNo } from "@/lib/llm";
import { runStore } from "@/lib/run-store";
import { executeWorkflow, nextNodeId, runRequestSchema, validateWorkflow } from "@/lib/workflow";
import { inngest } from "./client";

export const RUN_EVENT = "workflow/run";
const runEventSchema = runRequestSchema.extend({ runId: z.uuid() });
const failureSchema = z.object({ event: z.object({ data: z.object({ runId: z.string() }) }) });

export const runWorkflow = inngest.createFunction(
  {
    id: "run-workflow",
    retries: 3,
    triggers: [{ event: RUN_EVENT }],
    onFailure: async ({ event, error }) => {
      const parsed = failureSchema.safeParse(event.data);
      if (parsed.success) runStore.failed(parsed.data.event.data.runId, error.message);
    },
  },
  async ({ event, step, attempt }) => {
    const parsed = runEventSchema.safeParse(event.data);
    if (!parsed.success) throw new NonRetriableError(`Invalid run event: ${parsed.error.message}`);
    const { runId, workflow, input } = parsed.data;

    const problems = validateWorkflow(workflow);
    if (problems.length > 0) throw new NonRetriableError(problems.join(" "));

    // Each visited node is one Inngest step. The step id carries the visit index, so a node
    // reached twice in a loop gets two steps, and finished steps are not re-run on replay.
    const result = await executeWorkflow(workflow, (node, i) =>
      step.run(`node-${i}-${node.id}`, async () => {
        runStore.nodeStarted(runId, node.id, attempt);
        try {
          const answer = await askYesNo(node.prompt, input);
          runStore.nodeAnswered(runId, node.id, answer, nextNodeId(workflow, node.id, answer));
          return answer;
        } catch (err) {
          runStore.nodeFailed(runId, node.id, err instanceof Error ? err.message : String(err));
          throw err;
        }
      }),
    );

    runStore.completed(runId, result.endedBy);
    return result;
  },
);

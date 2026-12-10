import { z } from "zod";

/** Hard stop for cyclic graphs, so a YES-loop cannot run (and bill) forever. */
export const MAX_STEPS = 25;

export const answerSchema = z.enum(["YES", "NO"]);
export type Answer = z.infer<typeof answerSchema>;
export type Branch = "yes" | "no";

export const workflowSchema = z.strictObject({
  nodes: z
    .array(z.strictObject({ id: z.string().min(1).max(64), prompt: z.string().trim().min(1).max(2000) }))
    .min(1)
    .max(50),
  edges: z
    .array(z.strictObject({ source: z.string().min(1), target: z.string().min(1), branch: z.enum(["yes", "no"]) }))
    .max(100),
});
export type Workflow = z.infer<typeof workflowSchema>;
export type WorkflowNode = Workflow["nodes"][number];

export const runRequestSchema = z.strictObject({
  workflow: workflowSchema,
  input: z.string().trim().min(1).max(4000),
});
export type RunRequest = z.infer<typeof runRequestSchema>;

export type TraceEntry = { nodeId: string; answer: Answer; nextNodeId: string | null };
export type Decide = (node: WorkflowNode, stepIndex: number) => Promise<Answer>;

/** Returns human-readable problems; an empty list means the graph can run. */
export function validateWorkflow(wf: Workflow): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const n of wf.nodes) {
    if (ids.has(n.id)) errors.push(`Duplicate node id "${n.id}".`);
    ids.add(n.id);
  }

  const seenBranch = new Set<string>();
  for (const e of wf.edges) {
    for (const end of [e.source, e.target]) {
      if (!ids.has(end)) errors.push(`Edge points to unknown node "${end}".`);
    }
    const key = `${e.source}:${e.branch}`;
    if (seenBranch.has(key)) errors.push(`Node "${e.source}" has more than one ${e.branch.toUpperCase()} edge.`);
    seenBranch.add(key);
  }

  const starts = startNodes(wf);
  if (starts.length !== 1) {
    errors.push(`The workflow needs exactly one start node (a node with no incoming edge); found ${starts.length}.`);
  }
  return errors;
}

function startNodes(wf: Workflow): WorkflowNode[] {
  const targeted = new Set(wf.edges.filter((e) => e.source !== e.target).map((e) => e.target));
  return wf.nodes.filter((n) => !targeted.has(n.id));
}

export function nextNodeId(wf: Workflow, nodeId: string, answer: Answer): string | null {
  const branch: Branch = answer === "YES" ? "yes" : "no";
  return wf.edges.find((e) => e.source === nodeId && e.branch === branch)?.target ?? null;
}

/**
 * Walks the graph from the start node. `decide` is where each node becomes an
 * Inngest step; keeping it injected lets the traversal be tested without Inngest.
 */
export async function executeWorkflow(
  wf: Workflow,
  decide: Decide,
): Promise<{ trace: TraceEntry[]; endedBy: "leaf" | "max_steps" }> {
  const errors = validateWorkflow(wf);
  if (errors.length > 0) throw new Error(errors.join(" "));

  const byId = new Map(wf.nodes.map((n) => [n.id, n]));
  const trace: TraceEntry[] = [];
  let current: WorkflowNode | undefined = startNodes(wf)[0];

  for (let i = 0; current && i < MAX_STEPS; i++) {
    const answer = await decide(current, i);
    const next = nextNodeId(wf, current.id, answer);
    trace.push({ nodeId: current.id, answer, nextNodeId: next });
    if (next === null) return { trace, endedBy: "leaf" };
    current = byId.get(next);
  }
  return { trace, endedBy: "max_steps" };
}

/** The model answers through a JSON schema; anything but exactly YES/NO is an error. */
export function parseAnswer(raw: string | null): Answer {
  if (!raw) throw new Error("Model returned an empty response.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`Model response is not JSON: ${raw.slice(0, 100)}`);
  }
  const result = z.strictObject({ answer: answerSchema }).safeParse(parsed);
  if (!result.success) throw new Error(`Model did not answer YES or NO: ${raw.slice(0, 100)}`);
  return result.data.answer;
}

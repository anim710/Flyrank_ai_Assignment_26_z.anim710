import type { Answer, TraceEntry } from "./workflow";

export type RunStatus = "queued" | "running" | "completed" | "failed";
export type RunLog = { at: string; level: "info" | "error"; message: string; nodeId?: string };
export type RunState = {
  id: string;
  status: RunStatus;
  activeNodeId: string | null;
  trace: TraceEntry[];
  logs: RunLog[];
  error?: string;
};

const MAX_RUNS = 200;

// shortcut: in-process memory, so it only works while Next.js and the Inngest function share one
// server process (true for `next dev`/`next start`). Move to a database or Inngest Realtime before
// deploying to serverless or more than one instance.
const globalForRuns = globalThis as unknown as { __runs?: Map<string, RunState> };
const runs = (globalForRuns.__runs ??= new Map<string, RunState>());

function update(id: string, change: (run: RunState) => RunState): void {
  const run = runs.get(id);
  // A missing run means the server restarted mid-run; the Inngest dashboard still has the history.
  if (run) runs.set(id, change(run));
}

const log = (level: RunLog["level"], message: string, nodeId?: string): RunLog => ({
  at: new Date().toISOString(),
  level,
  message,
  nodeId,
});

export const runStore = {
  get: (id: string): RunState | undefined => runs.get(id),

  create(id: string): RunState {
    if (runs.size >= MAX_RUNS) runs.delete(runs.keys().next().value!);
    const run: RunState = { id, status: "queued", activeNodeId: null, trace: [], logs: [log("info", "Run queued.")] };
    runs.set(id, run);
    return run;
  },

  nodeStarted(id: string, nodeId: string, attempt: number): void {
    const suffix = attempt > 0 ? ` (retry ${attempt})` : "";
    update(id, (r) => ({
      ...r,
      status: "running",
      activeNodeId: nodeId,
      logs: [...r.logs, log("info", `Asking the model${suffix}…`, nodeId)],
    }));
  },

  nodeAnswered(id: string, nodeId: string, answer: Answer, nextNodeId: string | null): void {
    update(id, (r) => ({
      ...r,
      trace: [...r.trace, { nodeId, answer, nextNodeId }],
      logs: [...r.logs, log("info", `Answered ${answer}.`, nodeId)],
    }));
  },

  nodeFailed(id: string, nodeId: string, message: string): void {
    update(id, (r) => ({ ...r, logs: [...r.logs, log("error", message, nodeId)] }));
  },

  completed(id: string, endedBy: "leaf" | "max_steps"): void {
    const message = endedBy === "leaf" ? "Run finished: reached a node with no edge for its answer." : "Run stopped: step limit reached (the graph loops).";
    update(id, (r) => ({ ...r, status: "completed", activeNodeId: null, logs: [...r.logs, log("info", message)] }));
  },

  failed(id: string, message: string): void {
    update(id, (r) => ({
      ...r,
      status: "failed",
      error: message,
      logs: [...r.logs, log("error", `Run failed: ${message}`)],
    }));
  },
};

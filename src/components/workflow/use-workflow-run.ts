"use client";

import { useEffect, useState } from "react";
import type { RunState } from "@/lib/run-store";
import type { Workflow } from "@/lib/workflow";

const POLL_MS = 700;

async function problemMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { title?: string; detail?: string };
    return [body.title, body.detail].filter(Boolean).join(": ") || `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Starts a run on the server and polls it until it completes or fails. */
export function useWorkflowRun() {
  const [run, setRun] = useState<RunState | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runId = run?.id;
  const finished = run?.status === "completed" || run?.status === "failed";

  useEffect(() => {
    if (!runId || finished) return;
    let cancelled = false;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/v1/runs/${runId}`, { cache: "no-store" });
        if (!res.ok) throw new Error(await problemMessage(res));
        const next = (await res.json()) as RunState;
        if (!cancelled) setRun(next);
      } catch (err) {
        if (cancelled) return;
        // Stop polling: mark the run failed locally so the UI does not spin forever.
        setError(`Lost track of the run: ${errorText(err)}`);
        setRun((r) => (r ? { ...r, status: "failed" } : r));
      }
    }, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [runId, finished]);

  async function start(workflow: Workflow, input: string): Promise<void> {
    setStarting(true);
    setError(null);
    setRun(null);
    try {
      const res = await fetch("/api/v1/runs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workflow, input }),
      });
      if (!res.ok) throw new Error(await problemMessage(res));
      const { runId: id } = (await res.json()) as { runId: string };
      setRun({ id, status: "queued", activeNodeId: null, trace: [], logs: [] });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setStarting(false);
    }
  }

  const reset = () => {
    setRun(null);
    setError(null);
  };

  return { run, start, reset, starting, running: !!run && !finished, error, setError };
}

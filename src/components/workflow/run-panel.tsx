"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { RunState } from "@/lib/run-store";
import { cn } from "@/lib/utils";

type Props = {
  input: string;
  onInputChange: (value: string) => void;
  onRun: () => void;
  busy: boolean;
  run: RunState | null;
  error: string | null;
};

const statusVariant = { queued: "secondary", running: "default", completed: "outline", failed: "destructive" } as const;

export function RunPanel({ input, onInputChange, onRun, busy, run, error }: Props) {
  return (
    <aside className="flex w-96 shrink-0 flex-col gap-4 overflow-hidden border-l bg-background p-4">
      <section className="flex flex-col gap-2">
        <label htmlFor="run-input" className="text-sm font-medium">
          Input
        </label>
        <Textarea
          id="run-input"
          rows={5}
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          placeholder="The text every node's question is asked about, e.g. a customer message."
        />
        <Button onClick={onRun} disabled={busy || !input.trim()}>
          {busy ? "Running…" : "Run workflow"}
        </Button>
        {error && (
          <p role="alert" className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">
            {error}
          </p>
        )}
      </section>

      {run && (
        <>
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">Execution order</h2>
              <Badge variant={statusVariant[run.status]}>{run.status}</Badge>
            </div>
            <ol className="flex flex-col gap-1 text-sm">
              {run.trace.map((t, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="w-5 text-right text-muted-foreground">{i + 1}.</span>
                  <span className="font-mono">{t.nodeId}</span>
                  <span className={t.answer === "YES" ? "text-emerald-600" : "text-rose-600"}>{t.answer}</span>
                  <span className="text-muted-foreground">→ {t.nextNodeId ?? "end"}</span>
                </li>
              ))}
              {run.trace.length === 0 && <li className="text-muted-foreground">Waiting for the first step…</li>}
            </ol>
          </section>

          <section className="flex min-h-0 flex-1 flex-col gap-2">
            <h2 className="text-sm font-medium">Logs</h2>
            <ul aria-live="polite" className="flex-1 overflow-y-auto rounded-md border bg-muted/30 p-2 font-mono text-xs">
              {run.logs.map((l, i) => (
                <li key={i} className={cn("py-0.5", l.level === "error" && "text-destructive")}>
                  <span className="text-muted-foreground">{new Date(l.at).toLocaleTimeString()}</span>{" "}
                  {l.nodeId && <span className="font-semibold">[{l.nodeId}]</span>} {l.message}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </aside>
  );
}

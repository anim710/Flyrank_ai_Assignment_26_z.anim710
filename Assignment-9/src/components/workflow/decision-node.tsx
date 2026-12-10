"use client";

import { Handle, Position, useReactFlow, type NodeProps } from "@xyflow/react";
import { cn } from "@/lib/utils";
import type { DecisionNode, NodeStatus } from "./graph";

const statusStyle: Record<NodeStatus, string> = {
  idle: "border-border",
  active: "border-sky-500 ring-4 ring-sky-500/30 animate-pulse",
  yes: "border-emerald-500 ring-2 ring-emerald-500/30",
  no: "border-rose-500 ring-2 ring-rose-500/30",
  error: "border-destructive ring-4 ring-destructive/30",
};

const statusLabel: Partial<Record<NodeStatus, string>> = {
  active: "Thinking…",
  yes: "YES",
  no: "NO",
  error: "Failed",
};

export function DecisionNodeView({ id, data, selected }: NodeProps<DecisionNode>) {
  const { updateNodeData } = useReactFlow<DecisionNode>();
  const label = statusLabel[data.status];

  return (
    <div
      className={cn(
        "w-64 rounded-xl border-2 bg-card text-card-foreground shadow-sm transition-all",
        statusStyle[data.status],
        selected && data.status === "idle" && "border-primary",
      )}
    >
      <Handle type="target" position={Position.Top} className="!size-3 !bg-muted-foreground" />
      <div className="flex items-center justify-between border-b px-3 py-1.5 text-xs text-muted-foreground">
        <span className="font-mono">{id}</span>
        {label && <span className="font-semibold text-foreground">{label}</span>}
      </div>
      <textarea
        aria-label={`Prompt for node ${id}`}
        className="nodrag nowheel block w-full resize-none bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground"
        rows={3}
        placeholder="Ask a YES/NO question…"
        value={data.prompt}
        onChange={(e) => updateNodeData(id, { prompt: e.target.value })}
      />
      <div className="flex justify-between px-6 pb-1 text-[10px] font-semibold">
        <span className="text-emerald-600">YES</span>
        <span className="text-rose-600">NO</span>
      </div>
      <Handle id="yes" type="source" position={Position.Bottom} style={{ left: "20%" }} className="!size-3 !bg-emerald-500" />
      <Handle id="no" type="source" position={Position.Bottom} style={{ left: "80%" }} className="!size-3 !bg-rose-500" />
    </div>
  );
}

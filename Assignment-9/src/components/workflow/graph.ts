import type { Edge, Node } from "@xyflow/react";
import { z } from "zod";
import type { RunState } from "@/lib/run-store";
import { workflowSchema, type Branch, type Workflow } from "@/lib/workflow";

export type NodeStatus = "idle" | "active" | "yes" | "no" | "error";
export type DecisionNodeData = { prompt: string; status: NodeStatus };
export type DecisionNode = Node<DecisionNodeData, "decision">;
/** The edge type is the branch it represents, so React Flow renders YES and NO edges differently. */
export type BranchEdge = Edge<Record<string, never>, Branch>;

/** File format for localStorage and JSON export/import: the workflow plus node positions. */
export const savedWorkflowSchema = z.strictObject({
  version: z.literal(1),
  nodes: z
    .array(
      z.strictObject({
        id: z.string().min(1).max(64),
        prompt: z.string().max(2000),
        position: z.strictObject({ x: z.number(), y: z.number() }),
      }),
    )
    .max(50),
  edges: workflowSchema.shape.edges,
});
export type SavedWorkflow = z.infer<typeof savedWorkflowSchema>;

export const newNodeId = (): string => crypto.randomUUID().slice(0, 8);

export const makeEdge = (source: string, target: string, branch: Branch): BranchEdge => ({
  // One id per source+branch: connecting the same branch again replaces the old edge.
  id: `${source}-${branch}`,
  source,
  target,
  sourceHandle: branch,
  type: branch,
});

export function toSaved(nodes: DecisionNode[], edges: BranchEdge[]): SavedWorkflow {
  return {
    version: 1,
    nodes: nodes.map((n) => ({ id: n.id, prompt: n.data.prompt, position: n.position })),
    edges: edges.map((e) => ({ source: e.source, target: e.target, branch: e.type ?? "yes" })),
  };
}

export function fromSaved(saved: SavedWorkflow): { nodes: DecisionNode[]; edges: BranchEdge[] } {
  return {
    nodes: saved.nodes.map((n) => ({
      id: n.id,
      type: "decision",
      position: n.position,
      data: { prompt: n.prompt, status: "idle" },
    })),
    edges: saved.edges.map((e) => makeEdge(e.source, e.target, e.branch)),
  };
}

/** What the server runs: positions and UI state stripped. */
export function toWorkflow(nodes: DecisionNode[], edges: BranchEdge[]): Workflow {
  const { nodes: n, edges: e } = toSaved(nodes, edges);
  return { nodes: n.map(({ id, prompt }) => ({ id, prompt })), edges: e };
}

/** Per-node status and the edges a run has taken, derived from its trace. */
export function runDecorations(run: RunState | null): { nodeStatus: Map<string, NodeStatus>; takenEdgeIds: Set<string> } {
  const nodeStatus = new Map<string, NodeStatus>();
  const takenEdgeIds = new Set<string>();
  if (!run) return { nodeStatus, takenEdgeIds };

  for (const step of run.trace) {
    const branch: Branch = step.answer === "YES" ? "yes" : "no";
    nodeStatus.set(step.nodeId, branch);
    if (step.nextNodeId) takenEdgeIds.add(makeEdge(step.nodeId, step.nextNodeId, branch).id);
  }
  if (run.activeNodeId) nodeStatus.set(run.activeNodeId, run.status === "failed" ? "error" : "active");
  return { nodeStatus, takenEdgeIds };
}

export const EXAMPLE: SavedWorkflow = {
  version: 1,
  nodes: [
    { id: "intent", prompt: "Is this a support request?", position: { x: 250, y: 0 } },
    { id: "support", prompt: "Is the customer reporting something broken or not working?", position: { x: 0, y: 220 } },
    { id: "sales", prompt: "Is the customer asking about pricing or buying?", position: { x: 500, y: 220 } },
  ],
  edges: [
    { source: "intent", target: "support", branch: "yes" },
    { source: "intent", target: "sales", branch: "no" },
  ],
};

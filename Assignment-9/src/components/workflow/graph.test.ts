import { describe, expect, it } from "vitest";
import type { RunState } from "@/lib/run-store";
import { EXAMPLE, fromSaved, runDecorations, savedWorkflowSchema, toSaved, toWorkflow } from "./graph";

const baseRun: RunState = { id: "r1", status: "running", activeNodeId: null, trace: [], logs: [] };

describe("runDecorations", () => {
  it("marks answered nodes and the edges they took", () => {
    const d = runDecorations({
      ...baseRun,
      activeNodeId: "support",
      trace: [{ nodeId: "intent", answer: "YES", nextNodeId: "support" }],
    });
    expect(d.nodeStatus.get("intent")).toBe("yes");
    expect(d.nodeStatus.get("support")).toBe("active");
    expect([...d.takenEdgeIds]).toEqual(["intent-yes"]);
  });

  it("does not take an edge when the answer led nowhere", () => {
    const d = runDecorations({ ...baseRun, trace: [{ nodeId: "intent", answer: "NO", nextNodeId: null }] });
    expect(d.takenEdgeIds.size).toBe(0);
    expect(d.nodeStatus.get("intent")).toBe("no");
  });

  it("marks the node that was running as failed when the run fails", () => {
    const d = runDecorations({ ...baseRun, status: "failed", activeNodeId: "sales" });
    expect(d.nodeStatus.get("sales")).toBe("error");
  });

  it("returns nothing without a run", () => {
    const d = runDecorations(null);
    expect(d.nodeStatus.size).toBe(0);
  });
});

describe("saved workflow round trip", () => {
  it("survives fromSaved → toSaved and validates", () => {
    const { nodes, edges } = fromSaved(EXAMPLE);
    expect(toSaved(nodes, edges)).toEqual(EXAMPLE);
    expect(savedWorkflowSchema.safeParse(EXAMPLE).success).toBe(true);
  });

  it("strips positions for the server", () => {
    const { nodes, edges } = fromSaved(EXAMPLE);
    expect(toWorkflow(nodes, edges).nodes[0]).toEqual({ id: "intent", prompt: "Is this a support request?" });
  });

  it("rejects an imported file with unknown fields", () => {
    expect(savedWorkflowSchema.safeParse({ ...EXAMPLE, extra: 1 }).success).toBe(false);
  });
});

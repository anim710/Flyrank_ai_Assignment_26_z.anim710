import { describe, expect, it } from "vitest";
import {
  MAX_STEPS,
  executeWorkflow,
  parseAnswer,
  validateWorkflow,
  type Answer,
  type Workflow,
} from "./workflow";

const supportOrSales: Workflow = {
  nodes: [
    { id: "intent", prompt: "Is this a support request?" },
    { id: "support", prompt: "Is it urgent?" },
    { id: "sales", prompt: "Is it about pricing?" },
  ],
  edges: [
    { source: "intent", target: "support", branch: "yes" },
    { source: "intent", target: "sales", branch: "no" },
  ],
};

const answers =
  (byNode: Record<string, Answer>) =>
  async (node: { id: string }): Promise<Answer> =>
    byNode[node.id];

describe("validateWorkflow", () => {
  it("accepts a well-formed graph", () => {
    expect(validateWorkflow(supportOrSales)).toEqual([]);
  });

  it("rejects edges pointing to unknown nodes", () => {
    const wf = { ...supportOrSales, edges: [{ source: "intent", target: "ghost", branch: "yes" as const }] };
    expect(validateWorkflow(wf)).toContain('Edge points to unknown node "ghost".');
  });

  it("rejects two edges on the same branch of one node", () => {
    const wf = {
      ...supportOrSales,
      edges: [...supportOrSales.edges, { source: "intent", target: "sales", branch: "yes" as const }],
    };
    expect(validateWorkflow(wf)).toContain('Node "intent" has more than one YES edge.');
  });

  it("requires exactly one start node", () => {
    const wf = { ...supportOrSales, edges: [] };
    expect(validateWorkflow(wf)).toContain(
      "The workflow needs exactly one start node (a node with no incoming edge); found 3.",
    );
  });

  it("rejects duplicate node ids", () => {
    const wf = { nodes: [supportOrSales.nodes[0], supportOrSales.nodes[0]], edges: [] };
    expect(validateWorkflow(wf)).toContain('Duplicate node id "intent".');
  });
});

describe("executeWorkflow", () => {
  it("follows the YES edge and stops at a leaf", async () => {
    const result = await executeWorkflow(supportOrSales, answers({ intent: "YES", support: "NO" }));
    expect(result.trace).toEqual([
      { nodeId: "intent", answer: "YES", nextNodeId: "support" },
      { nodeId: "support", answer: "NO", nextNodeId: null },
    ]);
    expect(result.endedBy).toBe("leaf");
  });

  it("follows the NO edge", async () => {
    const result = await executeWorkflow(supportOrSales, answers({ intent: "NO", sales: "YES" }));
    expect(result.trace.map((t) => t.nodeId)).toEqual(["intent", "sales"]);
  });

  it("passes the step index to decide so each step gets a unique id", async () => {
    const seen: number[] = [];
    await executeWorkflow(supportOrSales, async (_node, i) => {
      seen.push(i);
      return "YES";
    });
    expect(seen).toEqual([0, 1]);
  });

  it("stops a cycle at MAX_STEPS", async () => {
    const loop: Workflow = {
      nodes: [
        { id: "a", prompt: "start?" },
        { id: "b", prompt: "again?" },
      ],
      edges: [
        { source: "a", target: "b", branch: "yes" },
        { source: "b", target: "b", branch: "yes" },
      ],
    };
    const result = await executeWorkflow(loop, async () => "YES");
    expect(result.trace).toHaveLength(MAX_STEPS);
    expect(result.endedBy).toBe("max_steps");
  });

  it("refuses an invalid workflow before calling the model", async () => {
    let calls = 0;
    const bad = { ...supportOrSales, edges: [] };
    await expect(
      executeWorkflow(bad, async () => {
        calls++;
        return "YES";
      }),
    ).rejects.toThrow(/start node/);
    expect(calls).toBe(0);
  });
});

describe("parseAnswer", () => {
  it.each([
    ['{"answer":"YES"}', "YES"],
    ['{"answer":"NO"}', "NO"],
  ])("parses %s", (raw, expected) => {
    expect(parseAnswer(raw)).toBe(expected);
  });

  it.each(['{"answer":"MAYBE"}', "YES", "", '{"answer":"yes"}', null])("rejects %s", (raw) => {
    expect(() => parseAnswer(raw)).toThrow();
  });
});

"use client";

import {
  Background,
  Controls,
  MarkerType,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { edgeTypes } from "./branch-edge";
import { DecisionNodeView } from "./decision-node";
import {
  EXAMPLE,
  fromSaved,
  makeEdge,
  newNodeId,
  runDecorations,
  savedWorkflowSchema,
  toSaved,
  toWorkflow,
  type BranchEdge,
  type DecisionNode,
  type SavedWorkflow,
} from "./graph";
import { RunPanel } from "./run-panel";
import { useWorkflowRun } from "./use-workflow-run";

const STORAGE_KEY = "ai-yes-no-workflow:v1";
const nodeTypes = { decision: DecisionNodeView };
const defaultEdgeOptions = { markerEnd: { type: MarkerType.ArrowClosed } };

function parseSaved(text: string): SavedWorkflow {
  const result = savedWorkflowSchema.safeParse(JSON.parse(text));
  if (!result.success) throw new Error(result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  return result.data;
}

function loadSaved(): SavedWorkflow {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return EXAMPLE;
  try {
    return parseSaved(raw);
  } catch (err) {
    // A corrupt or outdated save must not brick the editor; start from the example instead.
    console.warn("Ignoring unreadable saved workflow:", err);
    return EXAMPLE;
  }
}

function Editor() {
  const [initial] = useState(() => fromSaved(loadSaved()));
  const [nodes, setNodes, onNodesChange] = useNodesState<DecisionNode>(initial.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<BranchEdge>(initial.edges);
  const [input, setInput] = useState("Hi, my invoice export has been failing since this morning. Can you help?");
  const { run, start, reset, starting, running, error, setError } = useWorkflowRun();
  const { screenToFlowPosition, fitView } = useReactFlow();
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toSaved(nodes, edges)));
  }, [nodes, edges]);

  // Run state is layered over the graph for display only; it is never saved.
  const { nodeStatus, takenEdgeIds } = runDecorations(run);
  const viewNodes = nodes.map((n) => {
    const status = nodeStatus.get(n.id) ?? "idle";
    return status === n.data.status ? n : { ...n, data: { ...n.data, status } };
  });
  const viewEdges = edges.map((e) => (takenEdgeIds.has(e.id) ? { ...e, animated: true } : e));

  function onConnect(c: Connection) {
    if (c.sourceHandle !== "yes" && c.sourceHandle !== "no") return;
    const edge = makeEdge(c.source, c.target, c.sourceHandle);
    setEdges((es) => [...es.filter((e) => e.id !== edge.id), edge]);
  }

  function addNode() {
    const position = screenToFlowPosition({ x: window.innerWidth / 2 - 300, y: window.innerHeight / 2 - 80 });
    setNodes((ns) => [...ns, { id: newNodeId(), type: "decision", position, data: { prompt: "", status: "idle" } }]);
  }

  function load(saved: SavedWorkflow) {
    const next = fromSaved(saved);
    setNodes(next.nodes);
    setEdges(next.edges);
    reset();
    requestAnimationFrame(() => fitView());
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(toSaved(nodes, edges), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "workflow.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importJson(file: File) {
    try {
      load(parseSaved(await file.text()));
    } catch (err) {
      setError(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return (
    <div className="flex h-dvh">
      <div className="relative flex-1">
        <ReactFlow<DecisionNode, BranchEdge>
          nodes={viewNodes}
          edges={viewEdges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          defaultEdgeOptions={defaultEdgeOptions}
          // The app theme is light only; without this the canvas follows the OS and turns dark.
          forceColorMode="light"
          fitView
        >
          <Background />
          <Controls />
          <Panel position="top-left" className="flex gap-2">
            <Button size="sm" onClick={addNode}>
              Add node
            </Button>
            <Button size="sm" variant="outline" onClick={exportJson}>
              Export JSON
            </Button>
            <Button size="sm" variant="outline" onClick={() => fileInput.current?.click()}>
              Import JSON
            </Button>
            <Button size="sm" variant="ghost" onClick={() => load(EXAMPLE)}>
              Load example
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label="Import workflow JSON"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void importJson(file);
              }}
            />
          </Panel>
          <Panel position="bottom-center" className="rounded-md bg-background/80 px-3 py-1 text-xs text-muted-foreground">
            Drag from the green (YES) or red (NO) handle to another node. Select a node or edge and press Backspace to delete it.
          </Panel>
        </ReactFlow>
      </div>
      <RunPanel
        input={input}
        onInputChange={setInput}
        onRun={() => void start(toWorkflow(nodes, edges), input)}
        busy={starting || running}
        run={run}
        error={error}
      />
    </div>
  );
}

export function WorkflowEditor() {
  return (
    <ReactFlowProvider>
      <Editor />
    </ReactFlowProvider>
  );
}

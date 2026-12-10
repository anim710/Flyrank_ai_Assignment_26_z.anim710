"use client";

import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from "@xyflow/react";
import type { Branch } from "@/lib/workflow";
import type { BranchEdge } from "./graph";

const look: Record<Branch, { color: string; label: string }> = {
  yes: { color: "#10b981", label: "YES" },
  no: { color: "#f43f5e", label: "NO" },
};

function makeBranchEdge(branch: Branch) {
  const { color, label } = look[branch];
  return function BranchEdgeView(props: EdgeProps<BranchEdge>) {
    const [path, labelX, labelY] = getBezierPath(props);
    // `animated` is set on edges the current run has taken; React Flow animates their dash.
    const width = props.animated || props.selected ? 3 : 2;
    return (
      <>
        <BaseEdge id={props.id} path={path} markerEnd={props.markerEnd} style={{ stroke: color, strokeWidth: width }} />
        <EdgeLabelRenderer>
          <span
            className="nodrag nopan pointer-events-auto absolute rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
            style={{ background: color, transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
          >
            {label}
          </span>
        </EdgeLabelRenderer>
      </>
    );
  };
}

export const edgeTypes = { yes: makeBranchEdge("yes"), no: makeBranchEdge("no") };

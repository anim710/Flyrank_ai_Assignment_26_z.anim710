"use client";

import dynamic from "next/dynamic";

// The editor reads the saved graph from localStorage on first render, so it only renders in the browser.
const WorkflowEditor = dynamic(() => import("@/components/workflow/workflow-editor").then((m) => m.WorkflowEditor), {
  ssr: false,
  loading: () => <p className="p-6 text-sm text-muted-foreground">Loading editor…</p>,
});

export default function Home() {
  return <WorkflowEditor />;
}

# AI YES/NO Workflow

A visual workflow editor where every node is an AI decision step that answers **YES** or **NO**.
The graph is drawn with React Flow. It runs as an Inngest function: each node is one Inngest step, and the model's answer picks the next edge.

## Stack

Next.js (App Router, TypeScript) · React Flow (`@xyflow/react`) · Inngest · OpenAI SDK · shadcn/ui · Tailwind

## Setup

```bash
npm install
cp .env.example .env.local   # then set OPENAI_API_KEY
```

Run two processes in two terminals:

```bash
npm run dev            # Next.js on http://localhost:3009
npm run dev:inngest    # Inngest dev server on http://localhost:8288
```

The Inngest dashboard at http://localhost:8288 shows each run and its steps.

## Using it

1. Each node is a YES/NO question. Click its text to edit the prompt.
2. Drag from a node's green handle (YES) or red handle (NO) to another node. Each branch has at most one edge; reconnecting it replaces the old one.
3. Type the **Input** (the text every question is asked about) and press **Run workflow**.
4. The run starts at the node with no incoming edge. It ends at a node that has no edge for its answer.

Example: "Is this a support request?" YES → Support node, NO → Sales node.

## How it works

```
Browser (React Flow)                 Next.js                              Inngest
POST /api/v1/runs  ───────────────▶  validate graph, send event  ──────▶  run-workflow function
GET  /api/v1/runs/:id (polling) ◀──  run state (in memory)  ◀──────────   one step per visited node:
                                                                           OpenAI → {"answer":"YES"|"NO"}
                                                                           → follow matching edge
```

- **One node = one Inngest step** (`node-<index>-<nodeId>`). Finished steps are memoized, so a retry never re-asks the model for nodes it already answered.
- **YES/NO only:** the model replies through a strict JSON schema (`enum: ["YES","NO"]`), and the reply is validated again before branching.
- **Cycles** are allowed, but a run stops after 25 steps.
- **Retries:** a failed node is retried up to 3 times by Inngest. Missing config (no API key) fails the run immediately instead.

| Path | Role |
|---|---|
| `src/lib/workflow.ts` | Graph schema, validation, traversal, answer parsing (unit-tested) |
| `src/lib/llm.ts` | OpenAI call with structured YES/NO output |
| `src/inngest/functions.ts` | The Inngest function: each node as a step |
| `src/lib/run-store.ts` | Run state and logs read by the UI |
| `src/app/api/v1/runs` | Start a run (`POST`), read a run (`GET /:id`); errors are RFC 9457 Problem Details |
| `src/components/workflow/` | React Flow editor, custom node and YES/NO edge types, run panel |

## Phase 4 features

- **Visual execution state:** the running node pulses; answered nodes turn green (YES) or red (NO); a failed node turns red.
- **Animated active edges:** the edges a run takes animate.
- **Execution logs panel:** execution order plus timestamped logs, including failed attempts and retries.
- **Save/load and JSON export/import:** the graph autosaves to localStorage; export and import a validated `workflow.json`.
- **Error handling and retry of failed nodes:** invalid graphs are rejected with a clear reason, failed nodes retry via Inngest, and errors show in the panel.
- **Better node styling:** shadcn/Tailwind cards with labelled YES/NO handles.

## Limits

- Run state lives in server memory. It works with `next dev`/`next start` on one process, but is lost on restart and won't work on serverless or across several instances. Before deploying, move it to a database or Inngest Realtime.
- There is no auth or rate limiting on `/api/v1/runs`. Anyone who can reach the server can spend your OpenAI credits, so add both before exposing it.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Next.js dev server |
| `npm run dev:inngest` | Local Inngest dev server, synced to `/api/inngest` |
| `npm test` | Unit tests (vitest) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |

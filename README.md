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

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Next.js dev server |
| `npm run dev:inngest` | Local Inngest dev server, synced to `/api/inngest` |
| `npm test` | Unit tests (vitest) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |

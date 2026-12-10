# report-api: your first background job (FlyRank A7)

A small Express API whose slow work runs in a background job.

- `POST /reports` answers **instantly** with `202 Accepted` and an id.
- An [Inngest](https://www.inngest.com) function does the ~8-second "slow work" in the background.
- `GET /reports/:id` reports progress: `pending` → `done` (or `failed`).
- A cron function, `heartbeat`, runs every minute and logs a summary. No request starts it.

The pattern: **accept fast, work in the background, report status.**

## Run it

Requirements: Node.js 20.6 or newer. No Inngest account is needed; everything runs locally.

```bash
npm install
```

Then use two terminals:

```bash
# Terminal 1: the API on http://localhost:3000
npm run start:dev

# Terminal 2: the Inngest Dev Server + dashboard on http://localhost:8288
npm run inngest:dev
```

Ask for a report and poll it:

```bash
curl -i -X POST http://localhost:3000/reports -H "Content-Type: application/json" -d '{"topic":"cats"}'
curl http://localhost:3000/reports/<id>      # pending
curl http://localhost:3000/reports/<id>      # ~10 s later: done
```

Run the tests with `npm test`. They use Node's built-in test runner and need neither server running.

> `npm run start:dev` loads [`dev.env`](dev.env), which sets `INNGEST_DEV=1`. That mode talks to the local Dev Server and turns off request signing.
> `npm start` is the production command. It refuses to start without `INNGEST_SIGNING_KEY`, and it refuses `INNGEST_DEV=1` together with `NODE_ENV=production`, so `/api/inngest` can never run unsigned in production by accident.

## Endpoints

| Method | Path | Answer |
|---|---|---|
| `GET` | `/health` | `200 {"status":"ok"}` |
| `POST` | `/reports` | Body `{"topic": "cats"}`. Returns `202 {"id", "status":"pending"}` and sends the `report/requested` event. Missing, blank or non-string `topic` → `400`, and no event is sent. |
| `GET` | `/reports/:id` | `200` with the report: `pending`, then `done` + `result` (or `failed` + `error`). Unknown id → `404`. |
| `*` | `/api/inngest` | The Inngest serve endpoint. The Dev Server calls it to run the functions. |

## Functions

| Function | Trigger | What it does |
|---|---|---|
| `say-hello` | event `test/hello` | `step.sleep` 5 s, then returns `"Hello from the background!"`. |
| `make-report` | event `report/requested` | `step.sleep("do-the-slow-work", "8s")`, then `step.run("build-report")` marks the report `done`. Topic `"fail"` throws `"The report oven is broken!"`. `retries: 2` (3 attempts in all); after the last attempt, `onFailure` marks the report `failed`. |
| `heartbeat` | cron `* * * * *` | Every minute, logs `heartbeat: <n> pending, <n> done, <n> failed`. |

## Proof: 202 now, report later

```text
$ time curl -i -X POST http://localhost:3000/reports -H "Content-Type: application/json" -d '{"topic":"cats"}'
HTTP/1.1 202 Accepted
Content-Type: application/json; charset=utf-8

{"id":"e2f727e4-bba8-49a5-8b6e-abd9f052e701","status":"pending"}
real	0m0.046s

$ curl -s http://localhost:3000/reports/e2f727e4-bba8-49a5-8b6e-abd9f052e701   # immediately
{"id":"e2f727e4-bba8-49a5-8b6e-abd9f052e701","topic":"cats","status":"pending"}

$ curl -s http://localhost:3000/reports/e2f727e4-bba8-49a5-8b6e-abd9f052e701   # ~10 s later
{"id":"e2f727e4-bba8-49a5-8b6e-abd9f052e701","topic":"cats","status":"done","result":"Report on \"cats\": everything you never knew you needed to know.","finishedAt":"2026-12-10T12:03:33.897Z"}
```

The request took **46 ms**, even though the work takes 8 seconds.

Bad input is rejected at the door:

```text
$ curl -i -X POST http://localhost:3000/reports -H "Content-Type: application/json" -d '{}'
HTTP/1.1 400 Bad Request
{"error":"topic is required and must be a non-empty string"}
```

## Dashboard

![Inngest Dev Server dashboard with make-report (completed and failed) and heartbeat runs](docs/dashboard.png)

The failed `make-report` run (topic `"fail"`): `build-report` ran for 1 m 21 s, and its step detail panel reports **2 retries**, so 3 attempts in all, with growing backoff between them, before the run ends **Failed**. `onFailure` then marked the report `failed`; that is the separate `inngest/function.failed` run in the list.

![Failed make-report run: build-report with 2 retries](docs/failed-run.png)

## Stage 3: retry or reject?

A missing topic is a wrong *input*: it will be just as wrong on every attempt, so the API rejects it with `400` and never queues a job. A broken oven is a wrong *moment*: the same job may succeed a few seconds later, so it deserves a retry with backoff.

## Stage 4: cron expressions

- Every day at 08:00: `0 8 * * *` (minute 0, hour 8, any day, any month, any weekday).
- Every Sunday at 22:00: `0 22 * * 0` (minute 0, hour 22, weekday 0 = Sunday).

Inngest evaluates cron in UTC unless the expression has a `TZ=` prefix, e.g. `TZ=Asia/Dhaka 0 8 * * *`.

## Idempotency (stretch)

`build-report` only changes a report that the API created and that is still `pending`. If the same `report/requested` event arrives twice, the second run finds the report already `done` and builds nothing. Events for ids the API never issued are ignored. Jobs must survive running twice because at-least-once delivery, retries and replays all mean a job *will* run twice someday.

## Limitations

- Reports live in an in-memory `Map`, so restarting the API forgets them. A job that finishes after a restart finds no pending report and does nothing.

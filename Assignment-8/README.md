# PDF report generator

FlyRank Backend Track, Week 4, Assignment A8. A small Express API queries a SQLite database, renders the results into a PDF with headless Chromium (Playwright), saves the file to disk, and serves it by link.

**Pipeline:** query (SQL aggregation) → render (HTML template → `page.pdf()`) → store (`reports/<id>.pdf` + a row in `reports`) → serve (`GET /reports/:id/file`).

**Dataset:** Option A, "the little shop": 200 random orders across 6 products, with amounts from 5 to 200 and dates within the last 30 days.

## Run it

Requires Node.js 22.13 or later. It uses the built-in `node:sqlite` module, which prints an "experimental" warning that you can ignore.

```bash
npm install
npx playwright install chromium   # one-time browser download
npm run seed                      # creates report.db with 200 orders (safe to run twice)
npm start                         # API on http://localhost:3000 (set PORT to change it)
```

Other scripts:

| Command | What it does |
|---|---|
| `npm run data` | Prints the aggregated report object as JSON (Stage 2) |
| `npm run pdf` | Renders `reports/test.pdf` directly, without the API (Stage 3) |
| `npm test` | Unit tests for the aggregation, plus API tests (create, 404, once-per-day, force, bad input) |

## API

| Method & path | Response |
|---|---|
| `GET /health` | `200 {"status":"ok"}` |
| `POST /reports` | `201 {"id":1,"file":"/reports/1/file"}` for a new report. `200` with the same body if a report already exists for today (UTC). Body `{"force": true}` always makes a new one. Any other body returns `400`. |
| `GET /reports/:id` | `200 {"id":1,"created_at":"…","file":"/reports/1/file"}`. Unknown id returns `404` |
| `GET /reports/:id/file` | The PDF (`application/pdf`). This is the only endpoint that sends the file's bytes. |

Errors are `application/problem+json` (RFC 9457), e.g. `{"type":"about:blank","title":"Report not found","status":404}`.

## The aggregation SQL

From [src/reportData.js](src/reportData.js):

```sql
-- 1 + 2: totals
SELECT COUNT(*) AS total_orders, COALESCE(SUM(amount), 0) AS total_revenue
FROM orders;

-- 3: top 5 products by revenue
SELECT product, COUNT(*) AS orders, SUM(amount) AS revenue
FROM orders
GROUP BY product
ORDER BY revenue DESC
LIMIT 5;

-- 4: orders per day, last 7 days (today included)
SELECT created_at AS day, COUNT(*) AS orders, SUM(amount) AS revenue
FROM orders
WHERE created_at >= date('now', '-6 days')
GROUP BY created_at
ORDER BY created_at;
```

The long table at the end of the PDF lists every order (`SELECT id, created_at, customer, product, amount FROM orders ORDER BY created_at DESC, id`). It runs past one page on purpose. `tr { break-inside: avoid }` stops rows from being cut in half, and `<thead>` makes the header repeat on every page.

## Proof: POST, then download

```text
$ time curl -i -X POST http://localhost:3000/reports
HTTP/1.1 201 Created
{"id":1,"file":"/reports/1/file"}
real    0m0.737s

$ curl -i http://localhost:3000/reports/1
HTTP/1.1 200 OK
{"id":1,"created_at":"2026-12-10T12:02:51.191Z","file":"/reports/1/file"}

$ curl -i http://localhost:3000/reports/42
HTTP/1.1 404 Not Found
{"type":"about:blank","title":"Report not found","status":404}

$ curl -o my-report.pdf http://localhost:3000/reports/1/file   # 200 application/pdf, 43 763 bytes
$ head -c 8 my-report.pdf
%PDF-1.4
```

Double-click proof: two POSTs sent at the same time, then a forced one, then a bad body:

```text
{"id":1,"file":"/reports/1/file"} 200
{"id":1,"file":"/reports/1/file"} 200
{"id":2,"file":"/reports/2/file"} 201     # {"force": true}
{"type":"about:blank","title":"Body must be empty or { \"force\": boolean }","status":400} 400
$ ls reports
1.pdf  2.pdf  test.pdf
```

Page 1 of a generated report (7 pages in total):

![Page 1 of a generated report](docs/page1.png)

## Stage 4: when would this work leave the request?

Generating 200 rows takes under a second, which is fine inside a request. I would move it to a background job (POST returns `202` and the client polls for status) once a report takes more than a couple of seconds, or once several users could request reports at the same time. Each render starts a whole Chromium, and a request held open for seconds is fragile: it can hit a timeout, the user can close the tab, or a deploy can kill it.

## Stage 5: what the once-per-day check protects against

The check stops double-clicks, client retries, and impatient refreshes from producing duplicate reports. Concurrent requests share the generation already in progress, so even two clicks within the same millisecond produce one file. Without a check like this, a job that emails the report would send every customer two copies, and if the job charges a card or sends a paid SMS, every duplicate costs real money.

## Design notes and known limits

- **Store and link:** the JSON responses contain only an id and a link. The PDF is rendered to a temp file, then the database row and the rename into `reports/<id>.pdf` happen in one synchronous step, so the API never points at a missing or half-written file.
- **Money:** `amount` is stored as whole currency units (INTEGER) with a `CHECK (amount > 0)`, so there is no floating-point money.
- **"Today"** means today in UTC, both for the once-per-day rule and for the "last 7 days" window.
- **The duplicate guard is per process.** The in-flight lock only deduplicates within one server process. Running several instances would need a unique key in the database, such as the report's day.
- **No auth and no rate limit.** This is a local exercise. Renders run one at a time, so `force` can't start a pile of Chromium processes at once, but a public deployment would still need authentication, rate limiting on `POST /reports`, and a retention policy for old PDFs.
- `reports/` and `report.db` are gitignored. The seed script is their recipe.

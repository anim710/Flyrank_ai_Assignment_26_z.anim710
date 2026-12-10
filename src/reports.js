// shortcut: in-memory store, lost on restart; move to a database before anything real depends on it.
export const reports = new Map();

// Only a report the API accepted and that is still pending may change. That makes
// a repeated job a no-op and ignores events for ids the API never created.
const pending = (id) => reports.get(id)?.status === "pending";

export function completeReport(id, result) {
  if (!pending(id)) return false;
  reports.set(id, { ...reports.get(id), status: "done", result, finishedAt: new Date().toISOString() });
  return true;
}

export function failReport(id, error) {
  if (!pending(id)) return false;
  reports.set(id, { ...reports.get(id), status: "failed", error });
  return true;
}

export function countByStatus() {
  const counts = { pending: 0, done: 0, failed: 0 };
  for (const { status } of reports.values()) counts[status] += 1;
  return counts;
}

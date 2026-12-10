import { Inngest } from "inngest";
import { completeReport, failReport, countByStatus } from "./reports.js";

// Dev mode (local Dev Server, no request signing) only when INNGEST_DEV=1 is set explicitly; see dev.env.
export const inngest = new Inngest({ id: "report-api" });

const sayHello = inngest.createFunction(
  { id: "say-hello", triggers: [{ event: "test/hello" }] },
  async ({ step }) => {
    await step.sleep("wait-a-moment", "5s");
    return "Hello from the background!";
  },
);

const makeReport = inngest.createFunction(
  {
    id: "make-report",
    triggers: [{ event: "report/requested" }],
    retries: 2,
    // Runs once all attempts are used up, so the status endpoint can say "failed" instead of "pending" forever.
    onFailure: ({ event, error }) => {
      failReport(event.data.event.data.id, error.message);
    },
  },
  async ({ event, step }) => {
    const { id, topic } = event.data;
    // Stand-in for real slow work: an AI call, a big export.
    await step.sleep("do-the-slow-work", "8s");
    return step.run("build-report", () => {
      if (topic === "fail") throw new Error("The report oven is broken!");
      const result = `Report on "${topic}": everything you never knew you needed to know.`;
      return { built: completeReport(id, result) };
    });
  },
);

// Every minute, for testing only; a real summary would run daily, e.g. "0 8 * * *" (cron runs in UTC).
const heartbeat = inngest.createFunction(
  { id: "heartbeat", triggers: [{ cron: "* * * * *" }] },
  async ({ logger }) => {
    const { pending, done, failed } = countByStatus();
    const summary = `heartbeat: ${pending} pending, ${done} done, ${failed} failed`;
    logger.info(summary);
    return summary;
  },
);

export const functions = [sayHello, makeReport, heartbeat];

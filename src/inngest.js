import { Inngest } from "inngest";
import { reports } from "./reports.js";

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
  { id: "make-report", triggers: [{ event: "report/requested" }] },
  async ({ event, step }) => {
    const { id, topic } = event.data;
    // Stand-in for real slow work: an AI call, a big export.
    await step.sleep("do-the-slow-work", "8s");
    return step.run("build-report", () => {
      const result = `Report on "${topic}": everything you never knew you needed to know.`;
      reports.set(id, { id, topic, status: "done", result, finishedAt: new Date().toISOString() });
      return result;
    });
  },
);

export const functions = [sayHello, makeReport];

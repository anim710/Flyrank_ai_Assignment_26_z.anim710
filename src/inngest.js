import { Inngest } from "inngest";

// Inngest v4 defaults to cloud mode; outside production we talk to the local Dev Server.
export const inngest = new Inngest({
  id: "report-api",
  isDev: process.env.NODE_ENV !== "production",
});

const sayHello = inngest.createFunction(
  { id: "say-hello", triggers: [{ event: "test/hello" }] },
  async ({ step }) => {
    await step.sleep("wait-a-moment", "5s");
    return "Hello from the background!";
  },
);

export const functions = [sayHello];

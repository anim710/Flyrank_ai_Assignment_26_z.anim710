import { describe, expect, it, vi } from "vitest";
import { inngest } from "@/inngest/client";
import { POST } from "./route";

const send = vi.spyOn(inngest, "send").mockResolvedValue({ ids: ["evt"] });

const validBody = JSON.stringify({
  workflow: { nodes: [{ id: "a", prompt: "Is this a support request?" }], edges: [] },
  input: "help",
});

describe("POST /api/v1/runs", () => {
  it("rejects a non-JSON content type before starting a run", async () => {
    // A cross-site page can send text/plain without a CORS preflight; it must not start a paid run.
    const res = await POST(new Request("http://x/api/v1/runs", { method: "POST", headers: { "content-type": "text/plain" }, body: validBody }));
    expect(res.status).toBe(415);
    expect(send).not.toHaveBeenCalled();
  });

  it("starts a run for a valid JSON request", async () => {
    const res = await POST(new Request("http://x/api/v1/runs", { method: "POST", headers: { "content-type": "application/json" }, body: validBody }));
    expect(res.status).toBe(202);
    expect(send).toHaveBeenCalledOnce();
  });
});

import { expect, it } from "vitest";
import { createQuireAiPiModelPort } from "./model-port";
import { createQuireAiPiHostRuntime } from "./host/client";

it("checks the exact final UTF-8 Pi body before sending, including model options and JSON escaping", async () => {
  const sizes: number[] = [];
  const port = createQuireAiPiModelPort(createQuireAiPiHostRuntime({
    hostUrl: "http://127.0.0.1:4789",
    profile: { id: "qk", label: "QK", provider: "test", model: "test", capabilities: { vision: true } },
    maxRetries: 0,
    fetch: async (_, init) => {
      sizes.push(new TextEncoder().encode(String(init?.body)).length);
      return new Response("data: " + JSON.stringify({ type: "done", reason: "stop", usage: {} }) + "\n\n",
        { headers: { "content-type": "text/event-stream" } });
    }
  }));
  const request = { system: "标题", prompt: JSON.stringify({ text: '报价 "明天"' }), signal: new AbortController().signal };
  await port.complete(request);
  const bytes = sizes[0]!;
  expect(bytes).toBeGreaterThan(50);
  await port.complete({ ...request, maxRequestBytes: bytes + 1 });
  await port.complete({ ...request, maxRequestBytes: bytes });
  await expect(port.complete({ ...request, maxRequestBytes: bytes - 1 })).rejects.toMatchObject({ code: "request-too-large" });
  expect(sizes).toEqual([bytes, bytes, bytes]);
});

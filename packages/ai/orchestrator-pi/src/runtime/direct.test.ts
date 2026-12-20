import { describe, expect, it } from "vitest";
import { createQuireAiPiDirectRuntime } from "./direct";

describe("direct runtime", () => {
  it("sends the selected DeepSeek effort, including explicit off for a profile with thinking disabled", async () => {
    const bodies: unknown[] = [];
    const fetch: typeof globalThis.fetch = async (_input, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return new Response("data: [DONE]\n\n", { headers: { "content-type": "text/event-stream" } });
    };
    for (const reasoning of [true, false]) {
      const runtime = createQuireAiPiDirectRuntime({
        id: "custom", providerName: "DeepSeek", api: "openai-completions", baseUrl: "https://api.deepseek.com/v1",
        modelId: "deepseek-flash", contextWindow: 64_000, maxTokens: 1000, reasoning, auth: { apiKey: "test" }, maxRetries: 0, fetch
      });
      expect(runtime.thinkingLevel).toBe(reasoning ? "high" : "off");
      for (const options of reasoning ? [{ reasoning: "high" as const }, { reasoning: "max" as const }, {}] : [{}]) {
        const stream = runtime.streamFn(runtime.model, { messages: [{ role: "user", content: "test", timestamp: 0 }] }, options);
        for await (const _event of stream) { /* drain */ }
      }
    }
    expect(bodies).toMatchObject([
      { thinking: { type: "enabled" }, reasoning_effort: "high" }, { thinking: { type: "enabled" }, reasoning_effort: "max" },
      { thinking: { type: "disabled" } }, { thinking: { type: "disabled" } }
    ]);
  });

  it("sends the system prompt with the system role through any OpenAI-compatible gateway", async () => {
    const bodies: unknown[] = [];
    const fetch: typeof globalThis.fetch = async (_input, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return new Response("data: [DONE]\n\n", { headers: { "content-type": "text/event-stream" } });
    };
    // A same-origin gateway hides the upstream provider from URL-based detection; reasoning models would otherwise use `developer`.
    const runtime = createQuireAiPiDirectRuntime({
      id: "gateway", providerName: "Gateway", api: "openai-completions", baseUrl: "http://localhost:3300/api/ai/profile",
      modelId: "deepseek-flash", contextWindow: 64_000, maxTokens: 1_000, reasoning: true, auth: { apiKey: "key" }, maxRetries: 0, fetch
    });
    const stream = runtime.streamFn(runtime.model, { systemPrompt: "简短回答", messages: [{ role: "user", content: "你好", timestamp: 0 }] });
    for await (const _event of stream) { /* drain */ }
    expect(bodies).toHaveLength(1);
    expect((bodies[0] as { messages: { role: string }[] }).messages[0]!.role).toBe("system");
    expect(JSON.stringify(bodies[0])).not.toContain("cache_control");
  });

  it("marks the instructions and the latest message for providers that cache marked prefixes", async () => {
    const bodies: { messages: { content: unknown }[] }[] = [];
    const fetch: typeof globalThis.fetch = async (_input, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return new Response("data: [DONE]\n\n", { headers: { "content-type": "text/event-stream" } });
    };
    const runtime = createQuireAiPiDirectRuntime({
      id: "qwen", providerName: "Qwen", api: "openai-completions", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
      modelId: "qwen3.7-plus", contextWindow: 64_000, maxTokens: 1_000, reasoning: false, auth: { apiKey: "key" }, maxRetries: 0, fetch
    });
    const stream = runtime.streamFn(runtime.model, { systemPrompt: "简短回答", messages: [{ role: "user", content: "你好", timestamp: 0 }] });
    for await (const _event of stream) { /* drain */ }
    expect(bodies[0]).toMatchObject({ preserve_thinking: true, enable_thinking: false });
    expect(bodies[0]!.messages.map(message => message.content)).toEqual([
      [{ type: "text", text: "简短回答", cache_control: { type: "ephemeral" } }],
      [{ type: "text", text: "你好", cache_control: { type: "ephemeral" } }]
    ]);
  });

  it("lets each call turn Qwen's thinking on or off", async () => {
    const bodies: unknown[] = [];
    const fetch: typeof globalThis.fetch = async (_input, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return new Response("data: [DONE]\n\n", { headers: { "content-type": "text/event-stream" } });
    };
    const runtime = createQuireAiPiDirectRuntime({
      id: "qwen", providerName: "Qwen", api: "openai-completions", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
      modelId: "qwen3.7-plus", contextWindow: 64_000, maxTokens: 1_000, reasoning: true, auth: { apiKey: "key" }, maxRetries: 0, fetch
    });
    for (const call of [{}, { reasoning: "high" as const }]) {
      const stream = runtime.streamFn(runtime.model, { messages: [{ role: "user", content: "你好", timestamp: 0 }] }, call);
      for await (const _event of stream) { /* drain */ }
    }
    expect(bodies).toMatchObject([{ enable_thinking: false }, { enable_thinking: true }]);
  });
});

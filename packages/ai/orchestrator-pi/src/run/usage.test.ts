import { expect, it } from "vitest";
import { createQuireAiPiCoordinator } from "../coordinator";
import { createQuireAiPiDirectRuntime } from "../runtime/direct";
import { createRunRequest, createTestDocument } from "../testing/fixtures";
import type { QuireAiAgentTraceEntry } from "../types";

/**
 * Send a tool call or a final answer, with accounting in a separate usage chunk like a streamed completion.
 * @param edit - Whether the model is requesting an edit.
 * @param usage - Optional provider totals.
 * @param thinking - Whether the provider streams a reasoning block before its answer.
 * @returns In-memory SSE response.
 */
function response(edit: boolean, usage?: object, thinking = false) {
  const delta = edit ? { tool_calls: [{ index: 0, id: "edit-1", type: "function", function: {
    name: "document_edit", arguments: JSON.stringify({ value: "private document text" })
  } }] } : { content: "Done." };
  const chunks = [
    ...(thinking ? [{ choices: [{ index: 0, delta: { reasoning_content: "private reasoning" }, finish_reason: null }] }] : []),
    { choices: [{ index: 0, delta: { role: "assistant", ...delta }, finish_reason: null }] },
    { choices: [{ index: 0, delta: {}, finish_reason: edit ? "tool_calls" : "stop" }] },
    ...(usage ? [{ choices: [], usage }] : [])
  ];
  return new Response(chunks.map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join("") + "data: [DONE]\n\n",
    { headers: { "content-type": "text/event-stream" } });
}

/** @param fetch - Simulated service. @returns A direct, reasoning-capable runtime. */
function direct(fetch: typeof globalThis.fetch) {
  return createQuireAiPiDirectRuntime({
    id: "test", providerName: "DeepSeek", api: "openai-completions", baseUrl: "https://api.deepseek.com",
    modelId: "deepseek-flash", contextWindow: 64_000, maxTokens: 1000, reasoning: true, auth: { apiKey: "test" }, maxRetries: 0, fetch
  });
}

const first = { prompt_tokens: 8000, prompt_cache_hit_tokens: 7200, prompt_cache_miss_tokens: 800,
  completion_tokens: 900, completion_tokens_details: { reasoning_tokens: 800 } };

it("accounts for each request once, isolates follow-ups and keeps the context gauge on the last request", async () => {
  const responses = [
    response(true, first),
    response(false, { prompt_tokens: 9000, prompt_tokens_details: { cached_tokens: 8000 }, completion_tokens: 30,
      completion_tokens_details: { reasoning_tokens: 10 } }),
    response(false)
  ];
  const runtime = direct(async () => responses.shift()!);
  const coordinator = createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Test" });
  const sdk = createTestDocument();
  const traces: QuireAiAgentTraceEntry[] = [];
  try {
    const result = await coordinator.run(createRunRequest(sdk.document, { id: "one", runtime, onTrace: entry => traces.push(entry) }));
    expect(result.context).toEqual({ tokens: 9030, window: 64000, compactAt: 48000 });
    expect(result.requests).toMatchObject([
      { attempt: 1, tools: ["document_edit"], durationMs: expect.any(Number), tokens: { input: 8000, cacheRead: 7200, output: 900, reasoning: 800 } },
      { attempt: 1, tools: [], tokens: { input: 9000, cacheRead: 8000, output: 30, reasoning: 10 } }
    ]);
    expect(JSON.stringify(result.requests)).not.toContain("private");
    expect(traces.at(-1)).toMatchObject({ kind: "agent", status: "succeeded", requests: result.requests });
    const followUp = await coordinator.run(createRunRequest(sdk.document, { id: "two", runtime }));
    expect(followUp.requests).toHaveLength(1);
    expect(followUp.requests?.[0]?.tokens).toBeUndefined();
    expect(JSON.stringify(await coordinator.getTranscript())).not.toContain('"requests":');
  } finally { await coordinator.close(); }
});

it("does not show zero reasoning for a thinking stream without a token breakdown", async () => {
  const runtime = direct(async () => response(false, { prompt_tokens: 400, completion_tokens: 55 }, true));
  const coordinator = createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Test" });
  try {
    const result = await coordinator.run(createRunRequest(createTestDocument().document, { id: "unreported" }));
    expect(result.requests?.[0]?.tokens?.output).toBe(55);
    expect(result.requests?.[0]?.tokens?.reasoning).toBeUndefined();
    expect(JSON.stringify(result.requests)).not.toContain("private");
  } finally { await coordinator.close(); }
});

it("emits the end of provider reasoning before the first answer delta", async () => {
  const runtime = direct(async () => response(false, first, true));
  const coordinator = createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Test" });
  const events: string[] = [];
  try {
    await coordinator.run(createRunRequest(createTestDocument().document, { id: "reasoning",
      onReasoningDelta: () => events.push("reasoning"), onReasoningEnd: () => events.push("end"),
      onContentDelta: () => events.push("answer") }));
    expect(events).toEqual(["reasoning", "end", "answer"]);
  } finally { await coordinator.close(); }
});

it("keeps the last settled model usage when the user stops during a tool", async () => {
  const stop = new AbortController();
  const runtime = direct(async () => response(true, first));
  const coordinator = createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Test" });
  const sdk = createTestDocument(async () => {
    stop.abort();
    return { value: {}, summary: "Stopped." };
  });
  const traces: QuireAiAgentTraceEntry[] = [];
  try {
    await expect(coordinator.run(createRunRequest(sdk.document, {
      id: "stopped", signal: stop.signal, onTrace: entry => traces.push(entry)
    }))).rejects.toMatchObject({ code: "cancelled" });
    expect(traces.at(-1)).toMatchObject({ kind: "agent", status: "cancelled",
      requests: [{ tools: ["document_edit"], tokens: { input: 8000, output: 900 } }] });
  } finally { await coordinator.close(); }
});

it("retains incurred usage on a stopped loop without counting the denied request", async () => {
  const runtime = direct(async () => response(true, first));
  const coordinator = createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Test", maxModelTurns: 1 });
  const traces: QuireAiAgentTraceEntry[] = [];
  try {
    await expect(coordinator.run(createRunRequest(createTestDocument().document,
      { id: "limited", onTrace: entry => traces.push(entry) }))).rejects.toMatchObject({ code: "turn-budget-exceeded" });
    expect(traces.at(-1)).toMatchObject({ kind: "agent", status: "failed", requests: [{ tools: ["document_edit"], tokens: { input: 8000 } }] });
  } finally { await coordinator.close(); }
});

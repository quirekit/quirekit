import { describe, expect, it } from "vitest";
import { createQuireAiPiCoordinator } from "../../coordinator";
import { createQuireAiPiDirectRuntime } from "../../runtime";
import { createRunRequest, createTestDocument } from "../../testing/fixtures";

/** A provider reporting boundary usage, without a live key or a million-token fixture.
 * @param window - Model context capacity.
 * @param boundary - Last reported turn size before the short follow-up.
 * @param autoCompactWindow - Optional experiment window.
 * @returns Conversation, recorded requests and the last two results.
 */
async function conversation(window: number, boundary: number, autoCompactWindow?: number) {
  const calls: { messages: unknown[]; tools?: unknown[]; tool_choice?: string; max_tokens: number }[] = [];
  const reported = [12_000, 24_000, boundary, 29_000, 30_000];
  const runtime = createQuireAiPiDirectRuntime({
    id: "test", providerName: "Test", api: "openai-completions", baseUrl: "https://api.deepseek.com",
    modelId: "deepseek-flash", contextWindow: window, maxTokens: 32_768, reasoning: true, auth: { apiKey: "test" }, maxRetries: 0,
    fetch: async (_, init) => {
      const call = JSON.parse(String(init?.body));
      calls.push(call);
      const summary = calls.length === 4 && boundary > (window > 400_000 && autoCompactWindow !== window ? (autoCompactWindow ?? 400_000) - 32_768 : window - 16_384);
      const usage = { prompt_tokens: (summary ? 12_100 : reported.shift() ?? 30_000) - 8, completion_tokens: 8 };
      const chunks = [
        { choices: [{ index: 0, delta: { role: "assistant", content: summary ? "Keep the approved wording." : "OK." }, finish_reason: null }] },
        { choices: [{ index: 0, delta: {}, finish_reason: "stop" }], usage }
      ];
      return new Response(chunks.map(chunk => "data: " + JSON.stringify(chunk) + "\n\n").join("") + "data: [DONE]\n\n",
        { headers: { "content-type": "text/event-stream" } });
    }
  });
  const sdk = createTestDocument();
  const agent = createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Edit this document.", autoCompactWindow });
  try {
    /** @param id - Run identity. @param prompt - Synthetic user request. @returns The settled run. */
    const send = (id: string, prompt: string) => agent.run(createRunRequest(sdk.document, { runtime, id, prompt }));
    await send("one", "Original instruction " + " old".repeat(12_000));
    await send("two", "User correction " + " new".repeat(12_000));
    const last = await send("three", "Latest task " + " end".repeat(12_000));
    const follow = await send("four", "Continue.");
    return { calls, last, follow };
  } finally { await agent.close(); }
}

describe("document conversation compaction", () => {
  it.each([128_000, 1_000_000])("avoids re-summarizing the previous summary at %i", async window => {
    const { calls, last, follow } = await conversation(window, window - 16_383, window);
    expect(last.requests?.map(r => !!r.summary)).toEqual([false, true]);
    expect(follow.requests?.map(r => !!r.summary)).toEqual([false]);
    expect(calls).toHaveLength(5);
    expect(last.context?.tokens).toBeLessThan(window / 2);
    expect(last.context?.estimated).toBe(true);
    expect(follow.context?.tokens).toBe(29_000);
    const next = JSON.stringify(calls[4]);
    expect(next).toContain("Keep the approved wording.");
    expect(next).toContain("User correction");
    expect(next).toContain("Latest task");
    expect(next).toContain("Original instruction");
    expect(next).toContain("characters omitted");
    expect(next.split(" old").length).toBeLessThan(1_200);
  });

  it("reuses the ordered model prefix for a summary and reports usage independently", async () => {
    const { calls, last } = await conversation(128_000, 111_617);
    const [,, main, summary] = calls;
    expect(summary!.tools).toEqual(main!.tools);
    expect(summary!.tool_choice).toBe(main!.tool_choice);
    expect(summary!.messages.slice(0, -1)).toEqual(main!.messages.slice(0, 3));
    expect(JSON.stringify(summary!.messages.at(-1))).not.toContain("Original instruction");
    expect(last.requests?.at(-1)).toMatchObject({ summary: true, summaryReason: "threshold", contextBefore: 111_617, tokens: { input: 12_092, output: 8 } });
    expect(last.requests?.at(-1)).toMatchObject({ summarizedMessages: 2, retainedMessages: 4, contextAfterEstimate: last.context?.tokens });
    expect(JSON.stringify(last.requests)).not.toContain("Original instruction");
  });

  it.each([undefined, 400_000])("separates the usable context (%s) from model capacity and summary output", async usable => {
    const baseline = await conversation(1_000_000, 367_233, 1_000_000);
    expect(baseline.calls).toHaveLength(4);
    const { calls, last } = await conversation(1_000_000, 367_233, usable);
    expect(calls).toHaveLength(5);
    expect(calls[3]!.max_tokens).toBe(13_107);
    expect(last.context).toMatchObject({ window: 1_000_000, compactAt: 367_232, estimated: true });
  });
});

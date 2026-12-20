import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { expect, it, vi } from "vitest";
import { createQuireAiPiDirectRuntime } from "../../runtime";
import { createQuireAiPiCoordinator } from "../../coordinator";
import { createRunRequest, createTestDocument, createTestRuntime } from "../../testing/fixtures";

/** @returns A write in a normal request, or an invalid reply to a summary request. */
function edit() {
  return fauxAssistantMessage(fauxToolCall("document_edit", { value: "revised" }, { id: "write-1" }), { stopReason: "toolUse" });
}

it("never executes a summary's tool request or commits it over the conversation", async () => {
  const { runtime } = createTestRuntime([
    fauxAssistantMessage("First."), fauxAssistantMessage("Second."), edit(), fauxAssistantMessage("Still here.")
  ]);
  const fixture = createTestDocument();
  const agent = createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Edit text." });
  try {
    await agent.run(createRunRequest(fixture.document, { id: "first" }));
    await agent.run(createRunRequest(fixture.document, { id: "second" }));
    const before = await agent.getTranscript();
    await expect(agent.compact("Preserve names.")).rejects.toMatchObject({ code: "provider-failed" });
    expect(fixture.invoke).not.toHaveBeenCalled();
    expect(await agent.getTranscript()).toEqual(before);
    expect((await agent.run(createRunRequest(fixture.document, { id: "next" }))).content).toBe("Still here.");
  } finally { await agent.close(); }
});

it("uses the newly selected model without replaying old assistant messages as its own", async () => {
  const old = createTestRuntime([fauxAssistantMessage("First."), fauxAssistantMessage("Latest.")], "old");
  const received: unknown[] = [];
  const next = createTestRuntime([
    context => { received.push(context); return fauxAssistantMessage("Preserve section seven."); },
    context => { received.push(context); return fauxAssistantMessage("Continued."); }
  ], "new");
  const { document } = createTestDocument();
  const agent = createQuireAiPiCoordinator({ ...old.runtime, systemPrompt: "Edit text." });
  try {
    await agent.run(createRunRequest(document, { id: "one" }));
    await agent.run(createRunRequest(document, { id: "two" }));
    expect(await agent.compact("Keep the approved section.", next.runtime)).toBe(true);
    expect(received[0]).not.toHaveProperty("tools");
    expect(JSON.stringify(received[0])).toContain("Keep the approved section.");
    const result = await agent.run(createRunRequest(document, { id: "three" }));
    expect(result.content).toBe("Continued.");
    expect(JSON.stringify(received[1])).toContain("Preserve section seven.");
    expect(old.faux.state.callCount).toBe(2);
  } finally { await agent.close(); }
});

it("refreshes a document only when resuming a tool chain, without replaying the write or losing the captured target", async () => {
  const received: unknown[] = [];
  const runtime = createQuireAiPiDirectRuntime({
    id: "test", providerName: "Test", api: "openai-completions", baseUrl: "https://api.deepseek.com",
    modelId: "deepseek-flash", contextWindow: 128_000, maxTokens: 32_768, reasoning: true, auth: { apiKey: "test" }, maxRetries: 0,
    fetch: async (_, init) => {
      received.push(JSON.parse(String(init?.body)));
      const n = received.length;
      const delta = n === 3 ? { tool_calls: [{ index: 0, id: "edit-1", type: "function", function: {
        name: "document_edit", arguments: JSON.stringify({ value: "revised" })
      } }] } : { content: n === 4 ? "Keep approved constraints." : "Verified." };
      const chunks = [
        { choices: [{ index: 0, delta: { role: "assistant", ...delta }, finish_reason: null }] },
        { choices: [{ index: 0, delta: {}, finish_reason: n === 3 ? "tool_calls" : "stop" }],
          usage: { prompt_tokens: n === 3 ? 115_000 : 24_000, completion_tokens: 8 } }
      ];
      return new Response(chunks.map(chunk => "data: " + JSON.stringify(chunk) + "\n\n").join("") + "data: [DONE]\n\n",
        { headers: { "content-type": "text/event-stream" } });
    }
  });
  const fixture = createTestDocument();
  const describeRequest = vi.fn((_requestId: string) => "Current authorized revision V42");
  const document = { ...fixture.document, describeRequest };
  const agent = createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Edit text." });
  try {
    await agent.run(createRunRequest(document, { id: "one", prompt: "A".repeat(46_000) }));
    await agent.run(createRunRequest(document, { id: "two", prompt: "B".repeat(46_000) }));
    const result = await agent.run(createRunRequest(document, { id: "three", requestId: "held", prompt: "C".repeat(46_000) }));
    expect(result.requests?.map(r => r.summary ?? false)).toEqual([false, true, false]);
    expect(result.content).toBe("Verified.");
    expect(fixture.invoke).toHaveBeenCalledOnce();
    expect(JSON.stringify(received[4])).toContain("Current authorized revision V42");
    expect(describeRequest).toHaveBeenCalledOnce();
    expect(fixture.releaseRequest).not.toHaveBeenCalledWith("held");
    expect(fixture.releaseRequest).toHaveBeenCalledWith(describeRequest.mock.calls[0]?.[0]);
    await agent.run(createRunRequest(document, { id: "four", prompt: "Another task" }));
    expect(describeRequest).toHaveBeenCalledOnce();
    expect(JSON.stringify(received[5])).not.toContain("Current authorized revision V42");
  } finally { await agent.close(); }
});

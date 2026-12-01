import { createModels, createProvider, fauxAssistantMessage, fauxToolCall, type Api, type AssistantMessage, type AssistantMessageEvent, type JsonObject, type Model, type Models, type ToolCall } from "@earendil-works/pi-ai";
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai/utils/event-stream";
import { parseStreamingJson } from "@earendil-works/pi-ai/utils/json-parse";
import { afterEach, describe, expect, it } from "vitest";
import { createQuireAiPiCoordinator } from "../../coordinator";
import { createTestDocument, createTestRuntime } from "../../testing/fixtures";
import { createQuireAiPiEventBatcher } from "./batch";
import { toCloneable } from "./clone";
import { connectQuireAiPiStreamWorker } from "./client";
import { streamsThroughWorker } from "./provider";
import { serveQuireAiPiStreams } from "./serve";
import type { QuireAiPiStreamCall, QuireAiPiStreamPort, QuireAiPiStreamWorker } from "./types";

const model: Model<Api> = {
  id: "stream-model", name: "stream-model", api: "openai-completions", provider: "stream-test", baseUrl: "https://example.invalid",
  reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 128_000, maxTokens: 8_000
};

/** @param content - Content blocks. @param stopReason - Stop reason. @returns An assistant message of the test model. */
const message = (content: AssistantMessage["content"], stopReason: AssistantMessage["stopReason"] = "stop"): AssistantMessage => ({
  role: "assistant", content, api: model.api, provider: model.provider, model: model.id, stopReason, timestamp: 0,
  usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } }
});

/**
 * A provider stream that writes one tool call's arguments in small pieces and parses the whole text so far after each,
 * as Pi's OpenAI-compatible provider does.
 * @param text - Tool arguments as JSON.
 * @param piece - Characters per piece.
 * @returns Stream function.
 */
function streamingToolCall(text: string, piece: number): Models["streamSimple"] {
  return (_model, _context, options) => {
    const stream = createAssistantMessageEventStream();
    void (async () => {
      const call: ToolCall = { type: "toolCall", id: "call-1", name: "document_edit", arguments: {} };
      const partial = message([call], "toolUse");
      stream.push({ type: "start", partial });
      stream.push({ type: "toolcall_start", contentIndex: 0, partial });
      let sent = "";
      for (let at = 0; at < text.length; at += piece) {
        if (options?.signal?.aborted) { stream.push({ type: "error", reason: "aborted", error: message([], "aborted") }); return; }
        sent += text.slice(at, at + piece);
        call.arguments = parseStreamingJson(sent) as JsonObject;
        stream.push({ type: "toolcall_delta", contentIndex: 0, delta: text.slice(at, at + piece), partial });
        if (at % (piece * 200) === 0) await new Promise(resolve => setTimeout(resolve, 0));
      }
      call.arguments = JSON.parse(text) as JsonObject;
      stream.push({ type: "toolcall_end", contentIndex: 0, toolCall: call, partial });
      stream.push({ type: "done", reason: "toolUse", message: partial });
    })();
    return stream;
  };
}

/** Channels opened by a test, closed after it. */
const channels: MessageChannel[] = [];
afterEach(() => { for (const channel of channels.splice(0)) { channel.port1.close(); channel.port2.close(); } });

/**
 * @param open - Stream function the Worker side serves.
 * @param timing - Collects the time the page side spends handling messages.
 * @returns The page's connection.
 */
function connect(open: Models["streamSimple"], timing?: { ms: number; messages: number }): QuireAiPiStreamWorker {
  const channel = new MessageChannel();
  channels.push(channel);
  serveQuireAiPiStreams(channel.port1 as unknown as QuireAiPiStreamPort, { open: () => ({ stream: open, streamSimple: open }), interval: 40 });
  const page: QuireAiPiStreamPort = {
    postMessage: message => channel.port2.postMessage(message),
    // Times every message the page handles, which is all the work the page does for a call.
    addEventListener: (type, listener) => channel.port2.addEventListener(type, event => {
      const start = performance.now();
      listener(event);
      if (timing) { timing.ms += performance.now() - start; timing.messages += 1; }
    }),
    start: () => channel.port2.start()
  };
  return connectQuireAiPiStreamWorker(page, { readyTimeoutMs: 2_000 });
}

/** @param stream - Event stream. @returns Its events. */
async function collect(stream: AsyncIterable<AssistantMessageEvent>): Promise<AssistantMessageEvent[]> {
  const events: AssistantMessageEvent[] = [];
  for await (const event of stream) events.push(event);
  return events;
}

const target = { api: "openai-completions", method: "streamSimple" } as const;
/** An empty transcript, as providers receive it. */
const transcript = { messages: [] } as unknown as QuireAiPiStreamCall[1];

describe("model stream worker", () => {
  it("joins consecutive deltas of one block and sends starts, ends and the final message at once", () => {
    const sent: { types: string[]; partial: unknown }[] = [];
    const timers: (() => void)[] = [];
    const batcher = createQuireAiPiEventBatcher((events, partial) => sent.push({ types: events.map(event => `${event.type}${"delta" in event ? `:${event.delta}` : ""}`), partial }), callback => { timers.push(callback); return () => undefined; });
    const partial = message([{ type: "text", text: "" }]);
    batcher.push({ type: "text_start", contentIndex: 0, partial });
    batcher.push({ type: "text_delta", contentIndex: 0, delta: "睡", partial });
    batcher.push({ type: "text_delta", contentIndex: 0, delta: "一觉", partial });
    expect(sent.map(batch => batch.types)).toEqual([["text_start"]]);
    timers.shift()!();
    batcher.push({ type: "text_delta", contentIndex: 0, delta: "，", partial });
    batcher.push({ type: "text_end", contentIndex: 0, content: "睡一觉，", partial });
    batcher.push({ type: "done", reason: "stop", message: partial });
    expect(sent.map(batch => batch.types)).toEqual([["text_start"], ["text_delta:睡一觉"], ["text_delta:，", "text_end"], ["done"]]);
    expect(sent[1]!.partial).toBe(partial);
  });

  it("leaves functions and signals out of what crosses to the Worker", () => {
    const schema = { type: "object", [Symbol("kind")]: "Object" };
    expect(toCloneable({ tools: [{ name: "edit", parameters: schema, execute: () => undefined }], signal: new AbortController().signal, reasoning: "high" }))
      .toEqual({ tools: [{ name: "edit", parameters: { type: "object" } }], reasoning: "high" });
  });

  it("streams a call through the channel with the arguments it was given, and stops it on abort", async () => {
    const text = JSON.stringify({ operations: [{ op: "replace", block: "b1", text: "新的标题" }] });
    const worker = connect(streamingToolCall(text, 3));
    const events = await collect(worker.stream(target, () => { throw new Error("local"); }, model, transcript, {}));
    expect(events.at(-1)?.type).toBe("done");
    const end = events.find(event => event.type === "toolcall_end");
    expect(end?.type === "toolcall_end" && end.toolCall.arguments).toEqual(JSON.parse(text));

    worker.close();

    // A long call is still streaming when the page aborts it.
    const longText = JSON.stringify({ value: "长".repeat(60_000) });
    const slow = connect(streamingToolCall(longText, 3));
    const controller = new AbortController();
    const long = slow.stream(target, () => { throw new Error("local"); }, model, transcript, { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    const aborted = await collect(long);
    expect(aborted.at(-1)).toMatchObject({ type: "error", reason: "aborted" });
    slow.close();
  });

  it("runs calls on the main thread when the Worker never reports ready", async () => {
    const page: QuireAiPiStreamPort = { postMessage: () => undefined, addEventListener: () => undefined };
    const worker = connectQuireAiPiStreamWorker(page, { readyTimeoutMs: 10 });
    const local = streamingToolCall(JSON.stringify({ value: "本地" }), 4);
    const events = await collect(worker.stream(target, local, model, transcript, {}));
    expect(events.at(-1)?.type).toBe("done");
    expect(events.find(event => event.type === "toolcall_end")).toMatchObject({ toolCall: { arguments: { value: "本地" } } });
  });

  it("lets the Agent run a tool call whose provider requests went through the Worker", async () => {
    const { runtime: faux, faux: handle } = createTestRuntime([
      fauxAssistantMessage([fauxToolCall("document_edit", { value: "经 Worker 的修改" }, { id: "call-worker" })], { stopReason: "toolUse" }),
      fauxAssistantMessage("改好了。")
    ], "worker-agent");
    const fake = handle.provider as unknown as { stream: Models["streamSimple"]; streamSimple: Models["streamSimple"] };
    const streams = { stream: fake.stream.bind(fake), streamSimple: fake.streamSimple.bind(fake) };
    const worker = connect(streams.streamSimple);
    // The provider the coordinator registers routes its requests through the Worker, as the runtimes do.
    const provider = createProvider({
      id: faux.model.provider, name: "Worker test", baseUrl: "https://example.invalid", models: [faux.model],
      auth: { apiKey: { name: "key", resolve: async () => ({ auth: { apiKey: "key" }, source: "test" }) } },
      api: streamsThroughWorker("openai-completions", streams as never, worker)
    } as never);
    const models = createModels();
    models.setProvider(provider);
    const runtime = { ...faux, models };
    const document = createTestDocument();
    const coordinator = createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Edit the document." });
    const result = await coordinator.run({
      id: "run-1", prompt: "改一下", document: document.document, requestId: document.document.captureRequest().id, runtime,
      signal: new AbortController().signal, onContentDelta: () => undefined, onReasoningDelta: () => undefined, onTrace: () => undefined
    });
    expect(result.content).toBe("改好了。");
    expect(document.invoke).toHaveBeenCalledWith(expect.objectContaining({ toolName: "document_edit", input: { value: "经 Worker 的修改" } }), expect.anything());
    await coordinator.close();
    worker.close();
  });

  it("keeps a 40 KB tool call off the page: few batches, little page time, and the arguments intact", async () => {
    const operations = Array.from({ length: 400 }, (_, index) => ({ op: "replace", block: `b${index}`, text: `第 ${index} 段经过优化的课件文字，包含一些说明和要点，${"内容".repeat(20)}` }));
    const text = JSON.stringify({ operations });
    expect(text.length).toBeGreaterThan(40_000);
    const timing = { ms: 0, messages: 0 };
    const worker = connect(streamingToolCall(text, 12), timing);
    const events = await collect(worker.stream(target, () => { throw new Error("local"); }, model, transcript, {}));
    const end = events.find(event => event.type === "toolcall_end");
    expect(end?.type === "toolcall_end" && end.toolCall.arguments).toEqual({ operations });
    // 3,600 provider pieces reach the page as a few dozen batches.
    expect(events.filter(event => event.type === "toolcall_delta").length).toBeLessThan(200);
    expect(timing.ms).toBeLessThan(100);
    worker.close();
  }, 30_000);
});

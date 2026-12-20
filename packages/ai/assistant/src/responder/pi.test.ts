import { createModels, fauxAssistantMessage, fauxProvider, type Context } from "@earendil-works/pi-ai";
import type { AiChatResponderRequest } from "@quirekit/ai-chat";
import { createQuireAiStoredSessions, type QuireAiPiModelRuntime } from "@quirekit/ai-orchestrator-pi";
import type { QuireDocumentSdk } from "@quirekit/ai-runtime";
import { describe, expect, it } from "vitest";
import { createMemoryConversationDatabase } from "../stores/conversations/database.test-support";
import { createQuireAiIndexedDbSessionFiles } from "../stores/conversations/session-files";
import { createQuireAiPiResponder } from "./pi";

/** @returns A document with no tools, enough for plain answers. */
function emptyDocument(): QuireDocumentSdk {
  let sequence = 0;
  return {
    documentId: "document", tools: () => [],
    captureRequest: () => ({ id: `request-${++sequence}`, documentId: "document", documentRevision: "revision" }),
    releaseRequest: () => undefined, invoke: async () => ({ value: null, summary: "" }), observeInput: () => undefined, checkInput: () => undefined,
    getOperation: () => undefined, subscribe: () => () => undefined, decidePreview: () => false, reviewRequest: () => false,
    presentReply: (text: string) => text, cancel: () => false, destroy: () => undefined
  } as unknown as QuireDocumentSdk;
}

/** @param contexts - Receives each provider call's context. @returns Faux Pi runtime answering every call. */
function runtime(contexts: Context[]): QuireAiPiModelRuntime {
  const faux = fauxProvider({ provider: "assistant-test", tokensPerSecond: 1_000_000, models: [{ id: "assistant-test-model" }] });
  faux.setResponses(Array.from({ length: 8 }, () => (context: Context) => { contexts.push(structuredClone(context)); return fauxAssistantMessage("好的"); }));
  const models = createModels();
  models.setProvider(faux.provider);
  return { models, model: faux.getModel(), streamFn: models.streamSimple.bind(models) };
}

/** @param document - Document. @param prompt - Request text. @returns A responder request. */
function request(document: QuireDocumentSdk, prompt: string): AiChatResponderRequest {
  return {
    id: `run-${prompt}`, prompt, document, requestId: document.captureRequest().id, signal: new AbortController().signal,
    model: { id: "m", label: "m", provider: "p", capabilities: { vision: false } }, authorizationMode: "full-access",
    onContentDelta: () => undefined, onReasoningDelta: () => undefined, onTrace: () => undefined
  };
}

/** @param context - Provider context. @returns The user texts the model was given. */
const asked = (context: Context | undefined) => (context?.messages ?? []).filter(message => message.role === "user")
  .map(message => typeof message.content === "string" ? message.content : message.content.map(part => part.type === "text" ? part.text : "").join(""));

describe("createQuireAiPiResponder with stored sessions", () => {
  it("reports unopened documents for full coverage even when the model skips every reader", async () => {
    const contexts: Context[] = [], events: unknown[] = [];
    const responder = createQuireAiPiResponder(() => runtime(contexts), { systemPrompt: "system", maxModelTurns: 4 });
    try {
      await responder.respond({ ...request(emptyDocument(), "通读所有附件"), onSource: source => events.push(source),
        attachments: [{ id: "a", kind: "document", name: "memo.docx", data: "", mediaType: "application/test", size: 8,
          parts: [{ name: "one", text: "first" }, { name: "two", text: "second" }] }] });
      expect(events).toMatchObject([{ kind: "coverage", complete: 0, missing: [1, 2], total: 2 }]);
      expect(asked(contexts.at(-1))[0]).toContain("attachment_list");
    } finally { await responder.destroy(); }
  });

  it("continues each conversation's own model memory after switching and deletes the shown one", async () => {
    const contexts: Context[] = [];
    const sessions = createQuireAiStoredSessions(createQuireAiIndexedDbSessionFiles(createMemoryConversationDatabase()));
    const responder = createQuireAiPiResponder(() => runtime(contexts), { systemPrompt: "system", maxModelTurns: 4, sessions, composePrompt: (_document, _id, prompt) => prompt });
    const document = emptyDocument();

    const first = await responder.respond(request(document, "第一段"));
    await responder.open!(undefined);
    const second = await responder.respond(request(document, "第二段"));
    expect(second.sessionId).not.toBe(first.sessionId);
    expect(asked(contexts.at(-1))).toEqual(["第二段"]);

    await responder.open!(first.sessionId);
    const resumed = await responder.respond(request(document, "接着第一段"));
    expect(resumed.sessionId).toBe(first.sessionId);
    expect(asked(contexts.at(-1))).toEqual(["第一段", "接着第一段"]);

    await responder.remove!(first.sessionId!);
    const fresh = await responder.respond(request(document, "删除后"));
    expect(fresh.sessionId).not.toBe(first.sessionId);
    expect(asked(contexts.at(-1))).toEqual(["删除后"]);
    await responder.destroy?.();
  });

  it("hands a message to the running request, which the model reads before it answers again", async () => {
    const contexts: Context[] = [];
    let responder!: ReturnType<typeof createQuireAiPiResponder>;
    const faux = fauxProvider({ provider: "steer-test", tokensPerSecond: 1_000_000, models: [{ id: "steer-test-model" }] });
    let steered: boolean | undefined;
    faux.setResponses([
      async (context: Context) => { contexts.push(structuredClone(context)); steered = await responder.steer!("改成三页"); return fauxAssistantMessage("先做两页"); },
      (context: Context) => { contexts.push(structuredClone(context)); return fauxAssistantMessage("好，改成三页"); }
    ]);
    const models = createModels();
    models.setProvider(faux.provider);
    responder = createQuireAiPiResponder(() => ({ models, model: faux.getModel(), streamFn: models.streamSimple.bind(models) }),
      { systemPrompt: "system", maxModelTurns: 4, composePrompt: (_document, _id, prompt) => prompt });
    const result = await responder.respond(request(emptyDocument(), "做两页"));
    expect(steered).toBe(true);
    expect(asked(contexts.at(-1))).toEqual(["做两页", "改成三页"]);
    expect(result.content).toBe("好，改成三页");
    expect(await responder.steer!("没有进行中的请求")).toBe(false);
  });

  it("branches a stored conversation from an answer, keeping the model's memory up to it", async () => {
    const contexts: Context[] = [];
    const sessions = createQuireAiStoredSessions(createQuireAiIndexedDbSessionFiles(createMemoryConversationDatabase()));
    const responder = createQuireAiPiResponder(() => runtime(contexts), { systemPrompt: "system", maxModelTurns: 4, sessions, composePrompt: (_document, _id, prompt) => prompt });
    const document = emptyDocument();
    const first = await responder.respond(request(document, "第一句"));
    await responder.respond(request(document, "第二句"));
    const copy = await responder.fork!(first.sessionId!, first.entryId!);
    expect(copy).toBeDefined();
    expect(copy).not.toBe(first.sessionId);
    await responder.open!(copy);
    await responder.respond(request(document, "分支里的第三句"));
    expect(asked(contexts.at(-1))).toEqual(["第一句", "分支里的第三句"]);
    await responder.destroy?.();
  });

  it("reopens a focused summary with the newest turn intact and a fresh context estimate", async () => {
    const contexts: Context[] = [];
    const sessions = createQuireAiStoredSessions(createQuireAiIndexedDbSessionFiles(createMemoryConversationDatabase()));
    const responder = createQuireAiPiResponder(() => runtime(contexts), { systemPrompt: "system", maxModelTurns: 4, sessions,
      composePrompt: (_document, _id, prompt) => prompt });
    const document = emptyDocument();
    try {
      for (const prompt of ["第一句", "第二句"]) await responder.respond(request(document, prompt));
      const last = await responder.respond(request(document, "第三句"));
      let estimate: unknown;
      const compacted = await responder.compact!({ id: "m", label: "m", provider: "p", capabilities: { vision: false } },
        { focus: "保留修订后的标题", measured: usage => { estimate = usage; } });
      expect(compacted).toBe(true);
      expect(estimate).toMatchObject({ estimated: true, tokens: expect.any(Number), compactAt: expect.any(Number) });
      expect(asked(contexts.at(-1)).at(-1)).toContain("保留修订后的标题");
      await responder.open!(undefined);
      await responder.open!(last.sessionId);
      await responder.respond(request(document, "压缩后"));
      const resumed = asked(contexts.at(-1));
      expect(contexts).toHaveLength(5);
      expect(resumed.slice(-2)).toEqual(["第三句", "压缩后"]);
      expect(resumed).not.toContain("第一句");
      expect(resumed[0]).toContain("好的");
    } finally { await responder.destroy?.(); }
  });
});

import { readableCompaction } from "./state";
import { describe, expect, it, vi } from "vitest";
import { createAiChatMemoryConversationLibrary } from "../conversations/memory";
import type { AiChatCompaction } from "../conversations/types";
import type { AiChatResponder } from "../types";
import { createAiChatController } from "./controller";
import { createChatFixture } from "./fixture.test-support";

type Settings = NonNullable<Parameters<NonNullable<AiChatResponder["compact"]>>[1]>;
const started: AiChatCompaction = { id: "c1", status: "running", startedAt: 1_000, before: 368_000 };
const completed: AiChatCompaction = { ...started, status: "completed", endedAt: 9_000, after: 41_000, summary: "标题不变。", requests: ["保留标题"] };

/** @returns A conversation with one answer, whose compaction the test settles by hand. */
async function conversation() {
  let settings!: Settings;
  let finish!: (outcome: AiChatCompaction) => void;
  const compact = vi.fn((_model: unknown, given?: Settings) => new Promise<boolean>((resolve, reject) => {
    settings = given!;
    settings.onCompaction!(started);
    finish = outcome => {
      settings.onCompaction!(outcome);
      if (outcome.status === "failed") reject(new Error("provider"));
      else resolve(outcome.status === "completed");
    };
    settings.signal!.addEventListener("abort", () => finish({ ...started, status: "stopped", endedAt: 2_000 }));
  }));
  const library = createAiChatMemoryConversationLibrary();
  const fixture = createChatFixture({ compact });
  const controller = createAiChatController({ ...fixture.options, conversations: library, documentKey: "a.docx" });
  await vi.waitFor(() => expect(controller.getSnapshot().pending).toBe(false));
  controller.setDraft("写一节");
  await controller.submit();
  const begin = async () => {
    const running = controller.compactConversation();
    await vi.waitFor(() => expect(settings).toBeDefined());
    return running;
  };
  const markers = () => controller.getSnapshot().messages.at(-1)!.parts!.flatMap(part => part.kind === "compaction" ? [part.compaction] : []);
  return { controller, library, respond: fixture.options.responder.respond, begin, markers, finish: (outcome: AiChatCompaction) => finish(outcome) };
}

describe("compacting a conversation on request", () => {
  it("keeps the draft editable, queues the next request and sends it after success", async () => {
    const { controller, begin, finish, markers, respond } = await conversation();
    const running = begin();
    await vi.waitFor(() => expect(controller.getSnapshot().compacting).toBe(true));
    await vi.waitFor(() => expect(markers()).toEqual([started]));
    controller.setDraft("再写一节");
    expect(controller.enqueue()).toBe(true);
    expect(respond).toHaveBeenCalledTimes(1);
    finish(completed);
    expect(await running).toBe(true);
    await vi.waitFor(() => expect(respond).toHaveBeenCalledTimes(2));
    expect(controller.getSnapshot()).toMatchObject({ queued: [], compacting: false });
    await controller.destroy();
  });

  it("stops without touching the draft or sending the queue", async () => {
    const { controller, begin, markers, respond } = await conversation();
    const running = begin();
    await vi.waitFor(() => expect(markers()).toHaveLength(1));
    controller.setDraft("排队的");
    controller.enqueue();
    controller.setDraft("还在写");
    controller.stop();
    expect(await running).toBe(false);
    expect(controller.getSnapshot()).toMatchObject({ draft: "还在写", pending: false, compacting: false, errorCode: undefined });
    expect(controller.getSnapshot().queued).toHaveLength(1);
    expect(markers()[0]?.status).toBe("stopped");
    expect(respond).toHaveBeenCalledTimes(1);
    await controller.destroy();
  });

  it("lets a retry take the place of a failed attempt", async () => {
    const { controller, begin, finish, markers } = await conversation();
    const running = begin();
    await vi.waitFor(() => expect(markers()).toHaveLength(1));
    finish({ ...started, status: "failed", endedAt: 2_000 });
    expect(await running).toBe(false);
    expect(controller.getSnapshot().errorCode).toBeUndefined();
    const retry = controller.compactConversation();
    await vi.waitFor(() => expect(controller.getSnapshot().compacting).toBe(true));
    await vi.waitFor(() => expect(markers()[0]?.status).toBe("running"));
    finish({ ...completed, id: "c1" });
    expect(await retry).toBe(true);
    expect(markers()).toEqual([completed]);
    await controller.destroy();
  });

  it("stores the marker, so reopening the conversation shows it in place", async () => {
    const { controller, library, begin, finish, markers } = await conversation();
    const running = begin();
    await vi.waitFor(() => expect(markers()).toHaveLength(1));
    finish(completed);
    await running;
    const id = controller.getSnapshot().conversationId;
    await vi.waitFor(async () => expect(JSON.stringify((await library.get(id))?.conversation)).toContain("标题不变。"));
    await controller.openConversation(undefined);
    await controller.openConversation(id);
    expect(markers()).toEqual([completed]);
    await controller.destroy();
  });

  it("stops the compaction before another conversation opens", async () => {
    const { controller, begin, markers } = await conversation();
    const running = begin();
    await vi.waitFor(() => expect(markers()).toHaveLength(1));
    await controller.openConversation(undefined);
    expect(await running).toBe(false);
    expect(controller.getSnapshot()).toMatchObject({ messages: [], pending: false, compacting: false });
    await controller.destroy();
  });
});

it("shows an automatic compaction inside the running answer and stops it with the turn", async () => {
  const fixture = createChatFixture({ respond: vi.fn(request => new Promise<never>((_, reject) => {
    request.onContentDelta("先读文档。");
    request.onCompaction!(started);
    request.onContentDelta("继续。");
    request.signal.addEventListener("abort", () => reject(new Error("aborted")));
  })) });
  const controller = createAiChatController(fixture.options);
  controller.setDraft("长任务");
  const turn = controller.submit();
  await vi.waitFor(() => expect(controller.getSnapshot().messages.at(-1)?.parts).toHaveLength(3));
  expect(controller.getSnapshot().messages.at(-1)!.parts!.map(part => part.kind)).toEqual(["content", "compaction", "content"]);
  controller.stop();
  await turn;
  expect(controller.getSnapshot().messages.at(-1)!.parts![1]).toMatchObject({ compaction: { status: "stopped" } });
  await controller.destroy();
});

it("applies the chosen usable context to requests and remembers it for the model", async () => {
  const saveContextLimits = vi.fn();
  const fixture = createChatFixture({ respond: vi.fn(async () => ({ content: "好", context: { tokens: 230_000, window: 1_000_000, compactAt: 367_232 } })) });
  const primaryModel = { ...fixture.options.primaryModel, contextWindowTokens: 1_000_000, maxOutputTokens: 32_768, suggestedContextTokens: 256_000 };
  const controller = createAiChatController({ ...fixture.options, primaryModel, modelSelectionStore: {
    loadSelectedModelId: () => undefined, saveSelectedModelId: () => undefined, loadContextLimits: () => undefined, saveContextLimits
  } });
  expect(controller.getSnapshot().contextLimit).toBe(256_000);
  controller.setDraft("一");
  await controller.submit();
  expect(fixture.options.responder.respond).toHaveBeenLastCalledWith(expect.objectContaining({ contextTokens: 256_000 }));
  controller.selectContextLimit("model");
  expect(controller.getSnapshot().context?.compactAt).toBe(983_616);
  await vi.waitFor(() => expect(saveContextLimits).toHaveBeenCalledWith({ [primaryModel.id]: "model" }));
  controller.setDraft("二");
  await controller.submit();
  expect(fixture.options.responder.respond).toHaveBeenLastCalledWith(expect.objectContaining({ contextTokens: 1_000_000 }));
  await controller.destroy();
});

it("shows the summary without the internal block ids the model keeps", () => {
  const document = { presentReply: (text: string) => text.replace("b5", "第 5 段") };
  expect(readableCompaction(document, { ...completed, summary: "b5 不能改" }).summary).toBe("第 5 段 不能改");
  expect(readableCompaction(document, started)).toBe(started);
});

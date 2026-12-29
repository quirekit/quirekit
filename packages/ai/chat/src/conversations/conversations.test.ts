import { describe, expect, it, vi } from "vitest";
import { createAiChatController } from "../session/controller";
import { createChatFixture } from "../session/fixture.test-support";
import { createAiChatMemoryConversationLibrary } from "./memory";

/** @param ms - Delay. @returns A promise resolving after it. */
const tick = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));

/** @returns A fixture whose responder reports a session per conversation and usage per answer. */
function stored() {
  let next = 0;
  const opened: (string | undefined)[] = [];
  const removed: string[] = [];
  let current: string | undefined;
  const fixture = createChatFixture({
    respond: vi.fn(async request => { current ??= `session-${++next}`; return { content: `answer to ${request.prompt}`, sessionId: current, context: { tokens: 3200, window: 128000 } }; }),
    open: vi.fn(async (id: string | undefined) => { opened.push(id); current = id; }),
    remove: vi.fn(async (id: string) => { removed.push(id); })
  });
  const conversations = createAiChatMemoryConversationLibrary();
  return { fixture, conversations, opened, removed };
}

describe("stored conversations", () => {
  it("accepts a programmatic first action after restoring the conversation list", async () => {
    const { fixture, conversations } = stored();
    const controller = createAiChatController({
      ...fixture.options, documentKey: "document",
      conversations: { ...conversations, list: async () => { await tick(); return []; } }
    });
    try {
      expect(controller.getSnapshot().pending).toBe(true);
      await controller.ready;
      controller.setDraft("Review the attached document");
      await controller.submit();
      expect(controller.getSnapshot().messages.at(-1)?.content).toBe("answer to Review the attached document");
    } finally { await controller.destroy(); }
  });

  it.each(["request-approval", "full-access"] as const)("honors the saved %s policy while opening the conversation list", async mode => {
    const { fixture, conversations } = stored();
    const controller = createAiChatController({
      ...fixture.options, documentKey: "document", defaultAuthorizationMode: "full-access",
      conversations: { ...conversations, list: async () => { await tick(); return []; } },
      authorizationModeStore: { loadAuthorizationMode: async () => mode, saveAuthorizationMode: vi.fn() }
    });
    expect(controller.getSnapshot().authorizationMode).toBe("request-approval");
    await vi.waitFor(() => expect(controller.getSnapshot().pending).toBe(false));
    expect(controller.getSnapshot().authorizationMode).toBe(mode);
    await controller.destroy();
  });

  it("saves every answered conversation, switches between them and continues the model's own session", async () => {
    const { fixture, conversations, opened } = stored();
    const controller = createAiChatController({ ...fixture.options, conversations, documentKey: "deck.pptx" });
    await tick();
    controller.setDraft("把第 3 页拆成两页");
    await controller.submit();
    await tick();
    const first = controller.getSnapshot();
    expect(first).toMatchObject({ conversationTitle: "把第 3 页拆成两页", sessionId: "session-1", context: { tokens: 3200, window: 128000 } });
    expect(first.conversations?.map(item => item.title)).toEqual(["把第 3 页拆成两页"]);

    await controller.reset();
    expect(controller.getSnapshot().messages).toEqual([]);
    expect(opened.at(-1)).toBeUndefined();
    controller.setDraft("给整份加动画");
    await controller.submit();
    await tick();
    expect(controller.getSnapshot().conversations?.map(item => item.title)).toEqual(["给整份加动画", "把第 3 页拆成两页"]);

    await controller.openConversation(first.conversationId);
    expect(opened.at(-1)).toBe("session-1");
    expect(controller.getSnapshot()).toMatchObject({ conversationId: first.conversationId, conversationTitle: "把第 3 页拆成两页", sessionId: "session-1", context: { tokens: 3200 } });
    expect(controller.getSnapshot().messages.map(message => message.content)).toEqual(["把第 3 页拆成两页", "answer to 把第 3 页拆成两页"]);
  });

  it("opens the latest conversation when a document is opened again, with unfinished answers stopped", async () => {
    const { fixture, conversations, opened } = stored();
    await conversations.put({
      id: "c1", documentKey: "deck.pptx", title: "旧的", pinned: false, createdAt: 1, updatedAt: 1, sessionId: "s1",
      conversation: { conversationId: "c1", messages: [{ id: "m1", role: "assistant", content: "…", createdAt: "", pending: true, status: "streaming" }], reviews: [], documentEvents: [], operationMessageIds: {} }
    });
    await conversations.put({ id: "c2", documentKey: "other.pptx", title: "别的文档", pinned: false, createdAt: 9, updatedAt: 9, conversation: { conversationId: "c2", messages: [], reviews: [], documentEvents: [], operationMessageIds: {} } });
    const controller = createAiChatController({ ...fixture.options, conversations, documentKey: "deck.pptx" });
    await tick();
    expect(opened).toEqual(["s1"]);
    expect(controller.getSnapshot()).toMatchObject({ conversationId: "c1", conversationTitle: "旧的", pending: false });
    expect(controller.getSnapshot().messages[0]).toMatchObject({ pending: false, status: "stopped" });
    expect(controller.getSnapshot().conversations?.map(item => item.id)).toEqual(["c1"]);
  });

  it("renames, pins and deletes, deleting the shown conversation opens the next with its session removed", async () => {
    const { fixture, conversations, removed } = stored();
    const controller = createAiChatController({ ...fixture.options, conversations, documentKey: "deck.pptx" });
    await tick();
    controller.setDraft("第一段");
    await controller.submit();
    await tick();
    const first = controller.getSnapshot().conversationId;
    await controller.reset();
    controller.setDraft("第二段");
    await controller.submit();
    await tick();
    await controller.pinConversation(first, true);
    await controller.renameConversation(first, "课件拆页");
    expect(controller.getSnapshot().conversations?.map(item => [item.title, item.pinned])).toEqual([["课件拆页", true], ["第二段", false]]);
    const second = controller.getSnapshot().conversationId;
    await controller.removeConversation(second);
    expect(removed).toEqual(["session-2"]);
    expect(controller.getSnapshot()).toMatchObject({ conversationId: first, conversationTitle: "课件拆页" });
    expect(controller.getSnapshot().conversations?.map(item => item.id)).toEqual([first]);
  });

  it("keeps the single in-memory conversation when the host stores none", async () => {
    const fixture = createChatFixture();
    const controller = createAiChatController(fixture.options);
    expect(controller.getSnapshot().conversations).toBeUndefined();
    controller.setDraft("hi");
    await controller.submit();
    await controller.reset();
    expect(fixture.options.responder.reset).toHaveBeenCalledOnce();
    expect(controller.getSnapshot().messages).toEqual([]);
  });
});

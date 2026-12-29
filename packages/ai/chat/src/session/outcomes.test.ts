import { describe, expect, it, vi } from "vitest";
import { createAiChatMemoryConversationLibrary } from "../conversations/memory";
import { createAiChatController } from "./controller";
import { createChatFixture } from "./fixture.test-support";
import { projectChatMessages } from "../transcript/projection";

/** @returns A document with one native model session and a guarded revision. */
async function workspace() {
  let revision = 0;
  const open = vi.fn(), fork = vi.fn(async () => "branch");
  const restore = vi.fn(async () => revision === 1 && --revision === 0);
  const fixture = createChatFixture({ open, fork, respond: async request => {
    if (request.prompt === "write") revision++;
    return { content: "done", sessionId: "original", entryId: request.prompt };
  } });
  const conversations = createAiChatMemoryConversationLibrary();
  const controller = createAiChatController({ ...fixture.options, conversations, documentKey: "book",
    watchEdits() {
      const before = revision;
      return () => revision !== before ? { title: "Report", restore } : undefined;
    }
  });
  await vi.waitFor(() => expect(controller.getSnapshot().pending).toBe(false));
  return { controller, open, fork, restore, conversations, edit: () => { revision++; } };
}

describe("document results", () => {
  it("keeps the original session while resuming the exact preceding answer and document", async () => {
    const { controller, open, fork, restore, conversations } = await workspace();
    controller.setDraft("read");
    await controller.submit();
    expect(controller.getSnapshot().outcome).toBeUndefined();
    controller.setDraft("write");
    await controller.submit();
    const before = controller.getSnapshot();
    expect(projectChatMessages(before, "en").at(-1)?.parts).toContainEqual(expect.objectContaining({ name: "document-result" }));
    expect(await controller.restoreCheckpoint!(before.messages.at(-1)!.id, true)).toBe(true);
    expect(restore).toHaveBeenCalledOnce();
    expect(fork).toHaveBeenCalledWith("original", "read");
    expect(open).toHaveBeenLastCalledWith("branch");
    expect(controller.getSnapshot().messages).toHaveLength(2);
    expect(controller.getSnapshot().outcome).toBeUndefined();
    const original = await conversations.get(before.conversationId);
    expect(original?.conversation.messages).toHaveLength(4);
    expect(original?.conversation).not.toHaveProperty("outcome");
  });
  it("preserves the conversation if the document changes while preparing the branch", async () => {
    const { controller, open, edit, conversations } = await workspace();
    controller.setDraft("write");
    await controller.submit();
    const before = controller.getSnapshot();
    open.mockImplementationOnce(edit);
    expect(await controller.restoreCheckpoint!(before.messages.at(-1)!.id, true)).toBe(false);
    expect(open).toHaveBeenLastCalledWith("original");
    expect(controller.getSnapshot().conversationId).toBe(before.conversationId);
    expect(await conversations.list("book")).toHaveLength(1);
  });
  it("never rewinds a model when only the document was requested or a fork failed", async () => {
    const { controller, restore, fork } = await workspace();
    for (const prompt of ["read", "write"]) { controller.setDraft(prompt); await controller.submit(); }
    const id = controller.getSnapshot().messages.at(-1)!.id;
    fork.mockRejectedValueOnce(new Error("storage"));
    expect(await controller.restoreCheckpoint!(id, true)).toBe(false);
    expect(restore).not.toHaveBeenCalled();
    expect(await controller.restoreCheckpoint!(id, false)).toBe(true);
    expect(await controller.restoreCheckpoint!(id, false)).toBe(false);
    expect(controller.getSnapshot().messages).toHaveLength(4);
  });
  it("can resume before the first turn without losing the original chat", async () => {
    const { controller, conversations } = await workspace();
    controller.setDraft("write");
    await controller.submit();
    const before = controller.getSnapshot();
    expect(await controller.restoreCheckpoint!(before.messages[1]!.id, true)).toBe(true);
    expect(controller.getSnapshot().messages).toHaveLength(0);
    expect((await conversations.get(before.conversationId))?.conversation.messages).toHaveLength(2);
  });
});

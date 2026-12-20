import { expect, it, vi } from "vitest";
import { createAiChatMemoryConversationLibrary } from "../conversations/memory";
import { createAiChatController } from "./controller";
import { createChatFixture } from "./fixture.test-support";

it("persists a live plan before completion, opens it stopped and never reapplies a pending choice", async () => {
  const conversations = createAiChatMemoryConversationLibrary();
  const fixture = createChatFixture({
    async respond(turn) {
      turn.actions!.progress("plan", [{ label: "Read", state: "done" }, { label: "Edit", state: "running" }]);
      await turn.actions!.askUser([{ title: "Style?" }], turn.signal);
      return { content: "ok" };
    }
  });
  const one = createAiChatController({ ...fixture.options, conversations, documentKey: "a" });
  await vi.waitFor(() => expect(one.getSnapshot().pending).toBe(false));
  one.setDraft("Prepare");
  const running = one.submit();
  try {
    await vi.waitFor(async () => expect((await conversations.get(one.getSnapshot().conversationId))?.conversation.messages.at(-1)?.parts?.length).toBe(2));
    const two = createAiChatController({ ...createChatFixture().options, conversations, documentKey: "a" });
    await vi.waitFor(() => expect(two.getSnapshot().pending).toBe(false));
    expect(two.getSnapshot().messages.at(-1)).toMatchObject({ status: "stopped", parts: [
      { kind: "tasks" }, { kind: "question", state: "expired" }
    ] });
    await two.destroy();
  } finally { one.stop(); await running; await one.destroy(); }
});

it("retains a chain of native checkpoints but rejects a branch after a foreign revision", async () => {
  let revision = 0;
  const fixture = createChatFixture({ async respond() { revision++; return { content: "ok" }; } });
  const chat = createAiChatController({ ...fixture.options, watchEdits() {
    const before = revision;
    return () => {
      const after = revision;
      return { title: "Edits", history: { before, after, current: () => revision === after,
        async rewind(guard: () => boolean) { if (!guard()) return false; revision = before; return true; } },
        async restore() { if (revision !== after) return false; revision = before; return true; } };
    };
  } });
  for (const label of ["one", "two", "three"]) { chat.setDraft(label); await chat.submit(); }
  const first = chat.getSnapshot().messages[1]!.id;
  const middle = chat.getSnapshot().messages[3]!.id;
  expect(await chat.restoreCheckpoint!(middle, false)).toBe(true);
  expect(revision).toBe(1);
  revision = 10;
  expect(await chat.restoreCheckpoint!(first, false)).toBe(false);
  expect(revision).toBe(10);
  await chat.destroy();
});

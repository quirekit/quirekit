import { createQuireAiStoredSessions } from "@quirekit/ai-orchestrator-pi";
import { describe, expect, it } from "vitest";
import { createMemoryConversationDatabase } from "./database.test-support";
import { createQuireAiIndexedDbConversationLibrary } from "./library";
import { createQuireAiIndexedDbSessionFiles } from "./session-files";

/** @param id - Id. @param documentKey - Document. @returns A stored conversation. */
const record = (id: string, documentKey: string) => ({
  id, documentKey, title: id, pinned: false, createdAt: 1, updatedAt: 2, sessionId: `s-${id}`,
  conversation: { conversationId: id, messages: [], reviews: [], documentEvents: [], operationMessageIds: {} }
});

describe("browser conversation library", () => {
  it("lists one document's conversations as summaries and keeps the full record", async () => {
    const library = createQuireAiIndexedDbConversationLibrary(createMemoryConversationDatabase());
    await library.put(record("a", "deck.pptx"));
    await library.put(record("b", "other.pptx"));
    expect(await library.list("deck.pptx")).toEqual([{ id: "a", documentKey: "deck.pptx", title: "a", pinned: false, createdAt: 1, updatedAt: 2 }]);
    expect(await library.get("a")).toMatchObject({ sessionId: "s-a", conversation: { conversationId: "a" } });
    await library.remove("a");
    expect(await library.get("a")).toBeNull();
  });
});

describe("browser session files", () => {
  it("reads, appends, renames and lists files with directories implied by their paths", async () => {
    const files = createQuireAiIndexedDbSessionFiles(createMemoryConversationDatabase());
    await files.write("/sessions/a/1.jsonl", "one\n");
    await files.append("/sessions/a/1.jsonl", "two\n");
    await files.createDir("/sessions/b");
    expect(await files.read("/sessions/a/1.jsonl")).toBe("one\ntwo\n");
    expect(await files.info("/sessions/a")).toMatchObject({ kind: "directory" });
    expect((await files.list("/sessions")).map(entry => [entry.name, entry.kind]).sort()).toEqual([["a", "directory"], ["b", "directory"]]);
    await files.rename("/sessions/a/1.jsonl", "/sessions/a/2.jsonl");
    expect(await files.read("/sessions/a/1.jsonl")).toBeNull();
    expect((await files.list("/sessions/a")).map(entry => entry.name)).toEqual(["2.jsonl"]);
    await files.remove("/sessions", true);
    expect(await files.info("/sessions/a")).toBeNull();
  });

  it("keeps a model session that opens again from the same storage and deletes it with its files", async () => {
    const database = createMemoryConversationDatabase();
    let saved: string | undefined;
    const first = await createQuireAiStoredSessions(createQuireAiIndexedDbSessionFiles(database)).open(undefined, id => { saved = id; })({ fresh: false });
    expect(saved).toBe(first.metadata.id);
    const stored = createQuireAiStoredSessions(createQuireAiIndexedDbSessionFiles(database));
    const reopened = await stored.open(saved, () => { throw new Error("must not create"); })({ fresh: false });
    expect(reopened.metadata.id).toBe(saved);
    // Another start over the same storage, where the session is not open.
    const later = createQuireAiStoredSessions(createQuireAiIndexedDbSessionFiles(database));
    await later.remove(saved!);
    let created: string | undefined;
    await later.open(saved, id => { created = id; })({ fresh: false });
    expect(created).not.toBe(saved);
  });
});

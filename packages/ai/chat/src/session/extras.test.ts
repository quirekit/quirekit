import { describe, expect, it, vi } from "vitest";
import { createAiChatMemoryConversationLibrary } from "../conversations/memory";
import { createAiChatController } from "./controller";
import { createChatFixture } from "./fixture.test-support";

/** @param ms - Delay. @returns A promise resolving after it. */
const tick = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));

describe("steering, branching and compacting", () => {
  it("adds the draft to the running answer as a step, and falls back when nothing runs", async () => {
    let release!: () => void;
    const steer = vi.fn(async () => true);
    const fixture = createChatFixture({ respond: vi.fn(() => new Promise<{ content: string }>(resolve => { release = () => resolve({ content: "done" }); })), steer });
    const controller = createAiChatController(fixture.options);
    controller.setDraft("先做两页");
    const turn = controller.submit();
    await tick();
    controller.setDraft("改成三页");
    expect(await controller.steer()).toBe(true);
    expect(steer).toHaveBeenCalledWith("改成三页");
    expect(controller.getSnapshot().draft).toBe("");
    const answer = controller.getSnapshot().messages.at(-1)!;
    expect(answer.parts?.some(part => part.kind === "steer" && part.content === "改成三页")).toBe(true);
    release();
    await turn;
    controller.setDraft("没有进行中的请求");
    expect(await controller.steer()).toBe(false);
  });

  it("sends the expanded command text to the model while the conversation shows the draft", async () => {
    const fixture = createChatFixture();
    const controller = createAiChatController(fixture.options);
    controller.setDraft("/封面页 做一页封面");
    await controller.submit({ modelPrompt: "[Use the skill] 做一页封面" });
    expect(fixture.options.responder.respond).toHaveBeenCalledWith(expect.objectContaining({ prompt: "[Use the skill] 做一页封面" }));
    expect(controller.getSnapshot().messages[0]?.content).toBe("/封面页 做一页封面");
  });

  it("branches a stored conversation from an answer with the model session copied to it", async () => {
    let count = 0;
    const fork = vi.fn(async () => "session-copy");
    const open = vi.fn(async () => undefined);
    const fixture = createChatFixture({ respond: vi.fn(async request => ({ content: `answer ${request.prompt}`, sessionId: "session-1", entryId: `entry-${++count}` })), fork, open });
    const conversations = createAiChatMemoryConversationLibrary();
    const controller = createAiChatController({ ...fixture.options, conversations, documentKey: "deck.pptx" });
    await tick();
    controller.setDraft("第一句");
    await controller.submit();
    controller.setDraft("第二句");
    await controller.submit();
    await tick();
    const source = controller.getSnapshot().conversationId;
    const firstAnswer = controller.getSnapshot().messages[1]!;
    await controller.branchConversation(firstAnswer.id);
    expect(fork).toHaveBeenCalledWith("session-1", "entry-1");
    expect(open).toHaveBeenLastCalledWith("session-copy");
    const branch = controller.getSnapshot();
    expect(branch.conversationId).not.toBe(source);
    expect(branch.messages.map(message => message.content)).toEqual(["第一句", "answer 第一句"]);
    expect(branch.conversations?.find(item => item.id === branch.conversationId)?.branchOf).toBe(source);
    expect((await conversations.get(source))?.conversation.messages).toHaveLength(4);
  });

  it("compacts through the responder with the selected model", async () => {
    const compact = vi.fn(async () => true);
    const fixture = createChatFixture({ compact });
    const controller = createAiChatController(fixture.options);
    expect(await controller.compactConversation("保留用户纠正")).toBe(true);
    expect(compact).toHaveBeenCalledWith(expect.objectContaining({ id: "first" }), expect.objectContaining({ focus: "保留用户纠正" }));
  });

  it("marks a compaction after the latest answer and forgets the context measured before it", async () => {
    const compact = vi.fn(async () => true);
    const fixture = createChatFixture({ compact, respond: vi.fn(async () => ({ content: "done", context: { tokens: 700, window: 1000 } })) });
    const controller = createAiChatController(fixture.options);
    controller.setDraft("hello");
    await controller.submit();
    expect(controller.getSnapshot().context).toEqual({ tokens: 700, window: 1000 });
    await controller.compactConversation();
    expect(controller.getSnapshot().context).toBeUndefined();
    expect(controller.getSnapshot().messages.at(-1)?.parts?.at(-1)).toMatchObject({ kind: "compaction" });
    compact.mockResolvedValueOnce(false);
    expect(await controller.compactConversation()).toBe(false);
    expect(controller.getSnapshot().messages.at(-1)?.parts?.filter(part => part.kind === "compaction")).toHaveLength(1);
    await controller.destroy();
  });
});

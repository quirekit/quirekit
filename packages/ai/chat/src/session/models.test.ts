import { describe, expect, it, vi } from "vitest";
import { createAiChatMemoryConversationLibrary } from "../conversations/memory";
import type { AiChatModelDescriptor, AiChatThinkingLevel } from "../types";
import { createAiChatController } from "./controller";
import { createChatFixture } from "./fixture.test-support";

/** @param ms - Delay. @returns A promise resolving after it. */
const tick = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
const reasoning: AiChatModelDescriptor = { id: "deep", label: "Deep", provider: "DeepSeek", thinkingLevel: "high", capabilities: { vision: false, reasoning: true } };
const plain: AiChatModelDescriptor = { id: "plain", label: "Plain", provider: "Qwen", capabilities: { vision: false } };
const hosted: AiChatModelDescriptor = { id: "host", label: "Host", provider: "Host", capabilities: { vision: false, reasoning: true } };

/** @returns A fixture with a reasoning model, a plain one and a Host model, and a store kept in memory. */
function setup() {
  const fixture = createChatFixture();
  const saved: { selected?: string; pinned?: readonly string[]; levels?: Readonly<Record<string, AiChatThinkingLevel>> } = {};
  const store = {
    loadSelectedModelId: () => saved.selected, saveSelectedModelId: vi.fn((id: string) => { saved.selected = id; }),
    loadPinnedModelIds: () => saved.pinned, savePinnedModelIds: vi.fn((ids: readonly string[]) => { saved.pinned = ids; }),
    loadThinkingLevels: () => saved.levels, saveThinkingLevels: vi.fn((levels: Readonly<Record<string, AiChatThinkingLevel>>) => { saved.levels = levels; })
  };
  const options = { ...fixture.options, primaryModel: reasoning, availableModels: [plain, hosted], modelSelectionStore: store };
  return { fixture, options, saved, store };
}

describe("model preferences", () => {
  it("sends the chosen thinking level with the request and remembers it for that model", async () => {
    const { fixture, options, saved } = setup();
    const controller = createAiChatController(options);
    await tick();
    expect(controller.getSnapshot().thinkingLevel).toBe("high");
    controller.selectThinkingLevel("max");
    controller.setDraft("改一下");
    await controller.submit();
    expect(fixture.options.responder.respond).toHaveBeenLastCalledWith(expect.objectContaining({ thinkingLevel: "max" }));
    await tick();
    expect(saved.levels).toEqual({ deep: "max" });

    controller.selectModel("plain");
    expect(controller.getSnapshot().thinkingLevel).toBeUndefined();
    controller.selectThinkingLevel("max");
    expect(controller.getSnapshot().thinkingLevel).toBeUndefined();
    controller.selectModel("host");
    expect(controller.getSnapshot().thinkingLevel).toBeUndefined();
    controller.selectModel("deep");
    expect(controller.getSnapshot().thinkingLevel).toBe("max");

    const reopened = createAiChatController(options);
    await tick();
    expect(reopened.getSnapshot()).toMatchObject({ selectedModelId: "deep", thinkingLevel: "max" });
  });

  it("pins models in order and cycles through the pinned ones, or all of them when none is pinned", async () => {
    const { options, saved } = setup();
    const controller = createAiChatController(options);
    await tick();
    controller.cycleModel();
    expect(controller.getSnapshot().selectedModelId).toBe("plain");
    controller.pinModel("host", true);
    controller.pinModel("deep", true);
    controller.pinModel("unknown", true);
    expect(controller.getSnapshot().pinnedModelIds).toEqual(["host", "deep"]);
    await tick();
    expect(saved.pinned).toEqual(["host", "deep"]);
    controller.cycleModel();
    expect(controller.getSnapshot().selectedModelId).toBe("host");
    controller.cycleModel();
    expect(controller.getSnapshot().selectedModelId).toBe("deep");
    controller.pinModel("host", false);
    expect(controller.getSnapshot().pinnedModelIds).toEqual(["deep"]);
  });

  it("brings back the model a stored conversation used without changing the default for new ones", async () => {
    const { options, saved } = setup();
    const conversations = createAiChatMemoryConversationLibrary();
    const controller = createAiChatController({ ...options, conversations, documentKey: "deck.pptx" });
    await tick();
    controller.selectModel("plain");
    controller.setDraft("第一段");
    await controller.submit();
    await tick();
    const first = controller.getSnapshot().conversationId;
    await controller.reset();
    controller.selectModel("deep");
    controller.selectThinkingLevel("max");
    await controller.openConversation(first);
    expect(controller.getSnapshot()).toMatchObject({ selectedModelId: "plain", thinkingLevel: undefined });
    expect(saved.selected).toBe("deep");
  });
});

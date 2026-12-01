import { describe, expect, it } from "vitest";
import { createQuireAiModelSelectionStore } from "./model-selection";

/** @returns A Storage kept in a map. */
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() { return items.size; }, clear: () => items.clear(), key: index => [...items.keys()][index] ?? null,
    getItem: key => items.get(key) ?? null, setItem: (key, value) => { items.set(key, value); }, removeItem: key => { items.delete(key); }
  };
}

describe("model selection store", () => {
  it("keeps the selected model, the pins in order and the level chosen for each model", async () => {
    const storage = memoryStorage();
    const store = createQuireAiModelSelectionStore(storage);
    await store.saveSelectedModelId("deep");
    await store.savePinnedModelIds!(["deep", "qwen"]);
    await store.saveThinkingLevels!({ deep: "max" });
    const again = createQuireAiModelSelectionStore(storage);
    expect(await again.loadSelectedModelId()).toBe("deep");
    expect(await again.loadPinnedModelIds!()).toEqual(["deep", "qwen"]);
    expect(await again.loadThinkingLevels!()).toEqual({ deep: "max" });
  });

  it("drops values it cannot read", async () => {
    const storage = memoryStorage();
    storage.setItem("quirekit.ai.pinned-models.v1", "{broken");
    storage.setItem("quirekit.ai.thinking-levels.v1", JSON.stringify({ deep: "extreme", qwen: "off" }));
    const store = createQuireAiModelSelectionStore(storage);
    expect(await store.loadPinnedModelIds!()).toBeUndefined();
    expect(await store.loadThinkingLevels!()).toEqual({ qwen: "off" });
  });
});

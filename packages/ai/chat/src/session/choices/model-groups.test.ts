import { describe, expect, it } from "vitest";
import { groupModels } from "./model-groups";

/** @param id - Id. @param provider - Provider. @returns A descriptor. */
const model = (id: string, provider: string) => ({ id, label: id, provider, capabilities: { vision: false } });

describe("model menu groups", () => {
  it("lists favorites in pin order, then the rest by provider without repeating favorites", () => {
    const models = [model("a", "DeepSeek"), model("b", "Qwen"), model("c", "DeepSeek"), model("d", "OpenAI")];
    expect(groupModels(models, ["d", "a"]).map(group => [group.id, group.models.map(item => item.id)])).toEqual([
      ["pinned", ["d", "a"]], ["provider:Qwen", ["b"]], ["provider:DeepSeek", ["c"]]
    ]);
  });
});

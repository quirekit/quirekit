import { describe, expect, it } from "vitest";
import type { QuireBlockLayoutInput } from "../../engine/block-types";
import { createQuireBlockShapeCache } from "./shape";

/**
 * @param id - Input id.
 * @returns One ordinary empty-text input.
 */
function createInput(id: string): QuireBlockLayoutInput {
  return { id, range: { from: 0, to: 6 }, textFragments: [], layoutSignature: id };
}

describe("textblock input entries of one node", () => {
  it("keeps the input of each measure a paragraph is collected at", () => {
    const cache = createQuireBlockShapeCache();
    const node = {};
    const narrow = createInput("story");
    const wide = { ...createInput("story"), layoutSignature: "wide" };
    cache.setTextblockInput(node, 300, "story", 1, narrow);
    cache.setTextblockInput(node, 500, "story", 1, wide);

    expect(cache.getTextblockInput(node, 300, "story", 1)).toBe(narrow);
    expect(cache.getTextblockInput(node, 500, "story", 1)).toBe(wide);
  });

  it("replaces the earlier input of the same measure", () => {
    const cache = createQuireBlockShapeCache();
    const node = {};
    cache.setTextblockInput(node, 300, "story", 1, createInput("story"));
    const latest = { ...createInput("story"), layoutSignature: "latest" };
    cache.setTextblockInput(node, 300, "story", 1, latest);

    expect(cache.getTextblockInput(node, 300, "story", 1)).toBe(latest);
  });
});

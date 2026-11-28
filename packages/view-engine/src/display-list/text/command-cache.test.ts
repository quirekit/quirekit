import { describe, expect, it } from "vitest";
import { attachQuireTextFragmentSource, type QuireTextFragment } from "@quirekit/layout/text";
import { createTextFragmentCommand } from "./fragment/command";
import { createQuireDisplayCommandCache } from "./command-cache";

describe("text command placement precision", () => {
  it.each([false, true])("rebuilds horizontal placement without accumulating projected rounding (source=%s)", retainedSource => {
    const fragment: QuireTextFragment = {
      id: "p:text", text: "脚注", range: { from: 1, to: 3 }, font: "16px serif",
      rect: { x: 120 + 12.48, y: 20, width: 32, height: 24 }, baseline: 38,
      lineHeight: 24, caretStops: []
    };
    const next: QuireTextFragment = { ...fragment, rect: { ...fragment.rect, x: 415.7666666666667 + 12.48 } };
    if (retainedSource) attachQuireTextFragmentSource(next, fragment);
    const cache = createQuireDisplayCommandCache();
    const key = { nodeId: "p", fragmentIndex: 0, defaultFillStyle: "#000" };
    /** @param value - Fragment in the current projection. @returns Fresh command without cached translation. */
    const create = (value: QuireTextFragment) => createTextFragmentCommand({ id: "p:text", fragment: value, fillStyle: "#000" });
    cache.setTextFragmentCommands(fragment, key, [create(fragment)]);
    const commands = cache.getTextFragmentCommandsByKey(next, "p", 0, "#000") ?? [create(next)];
    expect(commands).toEqual([create(next)]);
    expect(cache.snapshot().misses).toBe(1);
  });
});

describe("text commands of a block that changed its id", () => {
  it("finds the commands through the retained source after the first frame under the new id", () => {
    const origin: QuireTextFragment = {
      id: "p-4:text", text: "正文", range: { from: 10, to: 12 }, font: "16px serif",
      rect: { x: 96, y: 20, width: 32, height: 24 }, baseline: 38, lineHeight: 24, caretStops: []
    };
    /** @param delta - Document positions the block moved by. @returns This frame's fragment of the renamed block. */
    const shifted = (delta: number): QuireTextFragment => {
      const fragment = { ...origin, id: "p-5:text", range: { from: 10 + delta, to: 12 + delta } };
      attachQuireTextFragmentSource(fragment, origin);
      return fragment;
    };
    /** @param fragment - Fragment under the new id. @returns Command a build without a cache produces. */
    const create = (fragment: QuireTextFragment) => createTextFragmentCommand({ id: "p-5:text-0", fragment, fillStyle: "#000" });
    const cache = createQuireDisplayCommandCache();
    cache.setTextFragmentCommands(origin, { nodeId: "p-4", fragmentIndex: 0, defaultFillStyle: "#000" },
      [createTextFragmentCommand({ id: "p-4:text-0", fragment: origin, fillStyle: "#000" })]);

    // The block is now the sixth child: nothing is retained under its new id yet.
    const first = shifted(2);
    expect(cache.getTextFragmentCommandsByKey(first, "p-5", 0, "#000")).toBeUndefined();
    cache.setTextFragmentCommands(first, { nodeId: "p-5", fragmentIndex: 0, defaultFillStyle: "#000" }, [create(first)]);

    // The next frame builds the value signature once and keeps the result on the source.
    const second = shifted(3);
    expect(cache.getTextFragmentCommandsByKey(second, "p-5", 0, "#000")).toEqual([create(second)]);
    expect(cache.snapshot()).toMatchObject({ shiftSignatureHits: 1, sourceShiftHits: 0 });

    // Every later frame goes through the source.
    for (const delta of [4, 5, 6]) {
      const next = shifted(delta);
      expect(cache.getTextFragmentCommandsByKey(next, "p-5", 0, "#000")).toEqual([create(next)]);
    }
    expect(cache.snapshot()).toMatchObject({ shiftSignatureHits: 1, sourceShiftHits: 3 });
  });
});

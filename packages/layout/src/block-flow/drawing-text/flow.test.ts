import { describe, expect, it } from "vitest";
import type { QuireTextFragment } from "../../text";
import { fitQuireDrawingTextFlow, resolveQuireDrawingTextFlows } from "./flow";

describe("drawing text flow", () => {
  it("uses link order and falls back to individual authors for incomplete chains", () => {
    const author = { storyId: "story", textFlow: { chainId: "chain", sequence: 0 } };
    const next = { storyId: null, textFlow: { chainId: "chain", sequence: 1 } };
    const last = { storyId: null, textFlow: { chainId: "chain", sequence: 2 } };
    expect(resolveQuireDrawingTextFlows([last, next, author])).toEqual([
      { storyId: "story", frames: [author, next, last] }
    ]);
    expect(resolveQuireDrawingTextFlows([last, author])).toEqual([{ storyId: "story", frames: [author] }]);
    expect(resolveQuireDrawingTextFlows([next])).toEqual([]);
  });

  it("keeps a mixed-format line together and leaves the next line's first position unread", () => {
    const first = fragment(11, 0), emphatic = fragment(14, 0), continuation = fragment(17, 18);
    const rect = { x: 0, y: 0, width: 80, height: 36 };
    const range = { from: 10, to: 21 };
    const paragraph = { id: "paragraph", rect, range, textFragments: [first, emphatic, continuation] };
    const story = { id: "story", rect, range, children: [paragraph] };
    expect(fitQuireDrawingTextFlow(story, 16, 11)).toMatchObject({ range: { from: 11, to: 11 }, children: [] });
    expect(fitQuireDrawingTextFlow(story, 30, 11)).toMatchObject({
      range: { from: 11, to: 17 },
      children: [{ range: { from: 11, to: 17 }, textFragments: [first, emphatic] }]
    });
    expect(fitQuireDrawingTextFlow(story, 36, 11).range).toEqual({ from: 11, to: 21 });
  });
});

/** @param from - Absolute source offset. @param y - Line-box top. @returns A measured run occupying three positions. */
function fragment(from: number, y: number): QuireTextFragment {
  return {
    id: String(from), text: "abc", range: { from, to: from + 3 },
    rect: { x: from, y, width: 24, height: 18 },
    baseline: y + 13, lineHeight: 18, font: "14px sans-serif", caretStops: []
  };
}

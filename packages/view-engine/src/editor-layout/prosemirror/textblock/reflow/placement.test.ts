import { describe, expect, it } from "vitest";
import type { ShapeTextblockFragmentsRequest } from "../shaping/types";
import { createPlacedShapeRequestReader } from "./placement";

describe("placed shaping request", () => {
  it("returns the collected request at its own placement", () => {
    const request = createRequest();
    const read = createPlacedShapeRequestReader(request);
    expect(read({ from: 10 })).toBe(request);
  });

  it("moves content bounds, run ranges and source anchors together and keeps the last placement", () => {
    const request = createRequest();
    const read = createPlacedShapeRequestReader(request);
    const moved = read({ from: 17 });

    expect(moved).toMatchObject({ id: request.id, node: request.node, contentStart: 18, contentEnd: 30 });
    expect(moved.runs.map(run => run.range)).toEqual([{ from: 18, to: 24 }, { from: 25, to: 30 }]);
    expect(moved.sourceAnchors.map(anchor => [anchor.position.pos, anchor.range])).toEqual([[24, { from: 24, to: 25 }]]);
    expect(request.runs[0]!.range).toEqual({ from: 11, to: 17 });
    expect(read({ from: 17 })).toBe(moved);
    expect(read({ from: 10 })).toBe(request);
    expect(read({ from: 17 })).toEqual(moved);
  });

  it("refuses to move a request that carries source capabilities", () => {
    const request = { ...createRequest(), sourceCapabilities: [{ sourceAnchorId: "field" }] } as unknown as ShapeTextblockFragmentsRequest;
    const read = createPlacedShapeRequestReader(request);
    expect(read({ from: 10 })).toBe(request);
    expect(() => read({ from: 11 })).toThrow(/must be rebound by its collector/u);
  });
});

/**
 * @returns Request of a paragraph at document position 10 holding two runs around one inline source.
 */
function createRequest(): ShapeTextblockFragmentsRequest {
  return {
    id: "paragraph-0-3",
    node: {},
    options: {},
    contentStart: 11,
    contentEnd: 23,
    runs: [
      { text: "before", range: { from: 11, to: 17 } },
      { text: "after", range: { from: 18, to: 23 } }
    ],
    sourceAnchors: [{ id: "image", nodeType: "image", range: { from: 17, to: 18 }, position: { pos: 17, bias: 1 }, affinity: "after" }],
    sourceCapabilities: [],
    metrics: { lineHeight: 20 },
    baseDirection: "ltr"
  } as unknown as ShapeTextblockFragmentsRequest;
}

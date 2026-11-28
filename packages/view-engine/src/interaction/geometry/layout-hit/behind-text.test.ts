import type { QuireLayoutSnapshot } from "../../../editor-layout";
import { describe, expect, it } from "vitest";
import { hitTestExactQuireLayoutSnapshot } from ".";

/** A paragraph whose only line runs from x 20 to x 84, over a picture behind the text. */
const snapshot = {
  state: {} as QuireLayoutSnapshot["state"],
  documentRect: { x: 0, y: 0, width: 300, height: 100 },
  viewportRect: { x: 0, y: 0, width: 300, height: 100 },
  domOverlays: [],
  hitTargets: [{
    id: "picture", range: { from: 0, to: 1 }, rect: { x: 0, y: 0, width: 300, height: 100 },
    layer: { plane: "drawing-behind-content" }, pointerPolicy: { kind: "select" }
  }],
  root: {
    id: "doc", kind: "block", range: { from: 0, to: 12 }, rect: { x: 0, y: 0, width: 300, height: 100 },
    children: [{
      id: "paragraph", kind: "block", range: { from: 2, to: 8 }, rect: { x: 20, y: 20, width: 260, height: 20 },
      textFragments: [{
        id: "run", text: "abcd", range: { from: 3, to: 7 }, rect: { x: 20, y: 20, width: 64, height: 20 },
        font: "16px serif", lineHeight: 20, baseline: 36,
        caretStops: [0, 1, 2, 3, 4].map((index) => ({ position: { pos: 3 + index }, localX: index * 16 }))
      }],
      children: []
    }]
  }
} satisfies QuireLayoutSnapshot;

describe("drawings behind text", () => {
  it("let a click on text reach the text, as in Word", () => {
    expect(hitTestExactQuireLayoutSnapshot({ snapshot, point: { x: 37, y: 30 } })).toEqual(
      expect.objectContaining({ kind: "position", position: expect.objectContaining({ pos: 4 }) })
    );
  });

  it("are still selected where no text covers them", () => {
    const hit = hitTestExactQuireLayoutSnapshot({ snapshot, point: { x: 200, y: 80 } });
    expect(hit).toEqual(expect.objectContaining({ layer: { plane: "drawing-behind-content" }, rect: snapshot.hitTargets[0]!.rect }));
  });
});

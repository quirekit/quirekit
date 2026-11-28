import { describe, expect, it } from "vitest";
import type { QuireLayoutNode } from "../../../layout";
import { findDeepestLayoutNodeAtPoint } from "./node-search";

/** @param id - Node id. @param fragments - Text fragment rectangles as [x, y, width]. @returns Full-width paragraph node. */
function paragraph(id: string, y: number, fragments: readonly [number, number, number][]): QuireLayoutNode {
  return { id, kind: "text", range: { from: 0, to: 1 }, rect: { x: 0, y, width: 400, height: 60 },
    textFragments: fragments.map(([x, top, width]) => ({ rect: { x, y: top, width, height: 20 } })) } as unknown as QuireLayoutNode;
}

describe("layout hit node search", () => {
  // A drop-cap frame and the paragraph beside it start at the same row and both span the flow's width.
  const frame = paragraph("frame", 0, [[0, 0, 40]]);
  const beside = paragraph("beside", 0, [[50, 0, 300], [50, 20, 300], [0, 40, 350]]);

  it("hits the paragraph beside a text frame where its text is nearer", () => {
    expect(findDeepestLayoutNodeAtPoint([frame, beside], { x: 120, y: 10 })?.id).toBe("beside");
    expect(findDeepestLayoutNodeAtPoint([frame, beside], { x: 380, y: 30 })?.id).toBe("beside");
  });

  it("hits the frame on its own text", () => {
    expect(findDeepestLayoutNodeAtPoint([frame, beside], { x: 20, y: 10 })?.id).toBe("frame");
  });

  it("keeps the first containing node when siblings do not overlap", () => {
    const next = paragraph("next", 60, [[0, 60, 100]]);
    expect(findDeepestLayoutNodeAtPoint([paragraph("first", 0, [[0, 0, 100]]), next], { x: 300, y: 50 })?.id).toBe("first");
  });
});

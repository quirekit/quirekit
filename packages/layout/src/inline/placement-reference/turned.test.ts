import { describe, expect, it } from "vitest";
import type { QuireInlineSourcePlacementDeclaration } from "../source-placement";
import { resolveQuireTurnedPagePlacementRect } from "./turned";

// Word's PDF of a vertical A4 page in points: physical body x 72–523.3, y 72–769.9, so the logical body is
// 697.9 wide and 451.3 tall from the shared corner, with 26.07pt between columns.
const body = { x: 72, y: 72, width: 697.9, height: 451.3 };
const page = { x: 0, y: 0, width: 595.3, height: 841.9 };
/** @param column - Zero-based column of the anchor line. @returns Its references. */
function references(column: number) {
  const line = { x: 72, y: 72 + 26.07 * column, width: 697.9, height: 26.07 };
  return { anchor: { ...line, width: 0 }, line, paragraph: line, containingRegion: body, column: body, margin: body, page };
}
/** @param h - Horizontal placement. @param v - Vertical placement. @returns A 72 × 36 picture placed by them. */
function picture(h: QuireInlineSourcePlacementDeclaration["inlinePlacement"],
  v: QuireInlineSourcePlacementDeclaration["blockPlacement"]): QuireInlineSourcePlacementDeclaration {
  return { objectId: "p", extent: { inlineSize: 36, blockSize: 72 }, layoutMode: "anchored", anchorMovement: "move-with-text",
    inlinePlacement: h, blockPlacement: v, flowExclusion: { kind: "none" }, paintOrder: "above-content", stackingOrder: 0,
    allowOverlap: true, constrainToRegion: false, lockAspectRatio: true, storyId: null, pageTurn: "vertical-rl" } as QuireInlineSourcePlacementDeclaration;
}
/** @param rect - Logical footprint. @returns Physical left, top, right and bottom, rounded. */
function physical(rect: { x: number; y: number; width: number; height: number }): number[] {
  const left = body.x + body.height - (rect.y + rect.height - body.y);
  return [left, rect.x, left + rect.height, rect.x + rect.width].map((value) => Math.round(value * 10) / 10);
}

describe("floating picture on a vertical page", () => {
  it("starts a column offset at the anchor line's right edge and keeps the picture inside the body", () => {
    const at = (column: number, offset: number) => physical(resolveQuireTurnedPagePlacementRect(references(column),
      picture({ kind: "offset", reference: "column", offset }, { kind: "offset", reference: "paragraph", offset: 0 }))!);
    expect(at(1, 0)).toEqual([451.3, 72, 523.3, 108]);
    expect(at(4, 0)).toEqual([419, 72, 491, 108]);
    expect(at(8, 72)).toEqual([386.7, 72, 458.7, 108]);
  });

  it("moves a paragraph offset down from the line start and places page and margin references physically", () => {
    const rect = (h: Parameters<typeof picture>[0], v: Parameters<typeof picture>[1]) => physical(resolveQuireTurnedPagePlacementRect(references(1), picture(h, v))!);
    expect(rect({ kind: "offset", reference: "column", offset: 144 }, { kind: "offset", reference: "paragraph", offset: 36 })).toEqual([451.3, 108, 523.3, 144]);
    expect(rect({ kind: "offset", reference: "page", offset: 72 }, { kind: "offset", reference: "page", offset: 144 })).toEqual([72, 144, 144, 180]);
    expect(rect({ kind: "alignment", reference: "margin", alignment: "end" }, { kind: "alignment", reference: "margin", alignment: "start" })).toEqual([451.3, 72, 523.3, 108]);
    expect(rect({ kind: "alignment", reference: "margin", alignment: "start" }, { kind: "alignment", reference: "margin", alignment: "end" })).toEqual([72, 733.9, 144, 769.9]);
  });
});

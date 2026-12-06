import { describe, expect, it } from "vitest";
import { createDrawingAnchorMovementPlacement, deriveDrawingAnchorMovement, resolveDrawingOffsetPlacement } from "./placement";

const references = {
  page: { x: 0, y: 0 }, margin: { x: 96, y: 96 }, column: { x: 96, y: 96 },
  paragraph: { x: 96, y: 300 }, line: { x: 96, y: 320 }, character: { x: 140, y: 320 }
};

describe("drawing placement rebasing", () => {
  it("turns an aligned axis into the same-reference offset of its laid-out origin", () => {
    const placement = resolveDrawingOffsetPlacement({
      horizontalPosition: { kind: "alignment", relativeTo: "column", alignment: "center" },
      verticalPosition: { kind: "offset", relativeTo: "paragraph", offset: 0 }
    }, { x: 250, y: 310 }, references);
    expect(placement).toEqual({
      horizontalPosition: { kind: "offset", relativeTo: "column", offset: 154 },
      verticalPosition: { kind: "offset", relativeTo: "paragraph", offset: 10 }
    });
  });

  it("moves a page-placed object with its text without moving it", () => {
    const anchor = {
      horizontalPosition: { kind: "offset", relativeTo: "page", offset: 38 },
      verticalPosition: { kind: "offset", relativeTo: "page", offset: 900 }
    } as const;
    const result = createDrawingAnchorMovementPlacement(anchor, "move-with-text", { x: 38, y: 900 }, references);
    expect(result).toEqual({
      anchorMovement: "move-with-text",
      horizontalPosition: { kind: "offset", relativeTo: "column", offset: -58 },
      verticalPosition: { kind: "offset", relativeTo: "paragraph", offset: 600 }
    });
    expect(deriveDrawingAnchorMovement(result!.horizontalPosition.relativeTo, result!.verticalPosition.relativeTo)).toBe("move-with-text");
  });

  it("fixes an object on its page against the page on both axes", () => {
    const result = createDrawingAnchorMovementPlacement({
      horizontalPosition: { kind: "alignment", relativeTo: "margin", alignment: "end" },
      verticalPosition: { kind: "offset", relativeTo: "line", offset: 4 }
    }, "fixed-on-page", { x: 500, y: 324 }, references);
    expect(result?.horizontalPosition).toEqual({ kind: "offset", relativeTo: "page", offset: 500 });
    expect(result?.verticalPosition).toEqual({ kind: "offset", relativeTo: "page", offset: 324 });
  });

  it("refuses a reference that layout did not provide", () => {
    expect(resolveDrawingOffsetPlacement({
      horizontalPosition: { kind: "offset", relativeTo: "character", offset: 0 },
      verticalPosition: { kind: "offset", relativeTo: "line", offset: 0 }
    }, { x: 0, y: 0 }, { page: { x: 0, y: 0 } })).toBeUndefined();
  });
});

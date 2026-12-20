import { describe, expect, it } from "vitest";
import { transformQuirePoint, type QuireDisplayCommand } from "@quirekit/renderer";
import { groupQuirePageTurnNodes, mapQuirePageTurnPoint, turnQuirePageAnswerRects, turnQuirePageArrowKey, turnQuirePageObjectCommands } from "./page-turn";
import { resolveQuirePageGeometryForIndex } from "./resolve";

// A4 portrait with 96px margins: the physical body is 602 × 931, the logical body 931 × 602.
const page = { pageIndex: 0, pageRect: { x: 0, y: 0, width: 794, height: 1123 },
  bodyRect: { x: 96, y: 96, width: 931, height: 602 }, writingMode: "vertical-rl" as const };

describe("vertical page turn", () => {
  it("turns the first logical line to the physical right edge of the body", () => {
    const { plain, turned } = groupQuirePageTurnNodes([
      { rect: { x: 96, y: 96, width: 931, height: 20 } },
      { rect: { x: 300, y: 40, width: 200, height: 20 } }
    ], [page]);
    expect(plain).toHaveLength(1);
    const turn = turned[0]!;
    expect(turn.frame.physical).toEqual({ x: 96, y: 96, width: 602, height: 931 });
    expect(transformQuirePoint({ x: 96, y: 96 }, turn.clip.transform)).toEqual({ x: 698, y: 96 });
    expect(turn.clip.pageRect).toEqual(page.pageRect);
  });

  it("keeps upright objects upright and turns text objects with the line", () => {
    const image: QuireDisplayCommand = { id: "image", kind: "fill-rect", rect: { x: 100, y: 100, width: 96, height: 48 }, fillStyle: "#000" };
    const [upright] = turnQuirePageObjectCommands([page], image.rect, image.rect, true, "image", [image]);
    const transform = upright?.kind === "clip" ? upright.transform : undefined;
    expect(transform).toMatchObject({ a: 1, b: 0, c: 0, d: 1 });
    expect(transformQuirePoint({ x: 148, y: 124 }, transform!)).toEqual({ x: 670, y: 148 });
    const [text] = turnQuirePageObjectCommands([page], image.rect, image.rect, false, "math", [image]);
    expect(text?.kind === "clip" ? text.transform : undefined).toMatchObject({ a: 0, b: 1, c: -1, d: 0 });
    expect(turnQuirePageObjectCommands([{ ...page, writingMode: undefined }], image.rect, image.rect, true, "image", [image])).toEqual([image]);
  });

  it("keeps the header and footer of landscape paper physical where the logical body reaches over them", () => {
    // A4 landscape: the logical body (931 × 602 turned to 602 tall) runs below the physical body into the footer.
    const landscape = { pageIndex: 0, pageRect: { x: 0, y: 0, width: 1123, height: 794 },
      bodyRect: { x: 96, y: 96, width: 602, height: 931 }, writingMode: "vertical-rl" as const };
    const footer = { rect: { x: 96, y: 720, width: 931, height: 30 }, layoutOwner: { region: { kind: "footer" } } };
    const { plain, turned } = groupQuirePageTurnNodes([footer, { rect: { x: 96, y: 96, width: 602, height: 20 } }], [landscape]);
    expect(plain).toEqual([footer]);
    expect(turned[0]?.nodes).toHaveLength(1);
    const pages = [{ ...landscape, bands: [{ from: 500, to: 520 }] }];
    expect(turnQuirePageAnswerRects(pages, { rect: { x: 400, y: 730, width: 1, height: 20 } }, 510).rect.width).toBe(1);
    expect(turnQuirePageAnswerRects(pages, { rect: { x: 400, y: 300, width: 1, height: 20 } }, 20).rect.height).toBe(1);
    const field: QuireDisplayCommand = { id: "field", kind: "fill-rect", rect: { x: 500, y: 730, width: 10, height: 20 }, fillStyle: "#000" };
    expect(turnQuirePageObjectCommands(pages, field.rect, field.rect, false, "field", [field], 510)).toEqual([field]);
  });

  it("draws borders measured from the text around the physical body", () => {
    const geometry = resolveQuirePageGeometryForIndex({ pageRect: page.pageRect, bodyRect: page.bodyRect, writingMode: "vertical-rl",
      borders: { offsetFrom: "text", zOrder: "back", display: "allPages", left: { style: "single", lineWidth: 1, space: 4 } } }, 0);
    expect(geometry.writingMode).toBe("vertical-rl");
    const left = geometry.borders!.strokes.find((stroke) => stroke.side === "left")!;
    expect(left.from).toEqual({ x: 91.5, y: 96 });
    expect(left.to.y).toBe(96 + 931);
  });

  it("maps clicks on the body band into the logical body and turns answers back onto the page", () => {
    // The top of the rightmost physical column is the start of the first logical line.
    expect(mapQuirePageTurnPoint([page], { x: 690, y: 100 })).toEqual({ x: 100, y: 104 });
    // Side margins reach the nearest column; the header band stays physical.
    expect(mapQuirePageTurnPoint([page], { x: 760, y: 100 })).toEqual({ x: 100, y: 34 });
    expect(mapQuirePageTurnPoint([page], { x: 400, y: 50 })).toEqual({ x: 400, y: 50 });
    const caret = turnQuirePageAnswerRects([page], { position: 3, rect: { x: 140, y: 96, width: 1, height: 20 } });
    expect(caret.rect).toEqual({ x: 678, y: 140, width: 20, height: 1 });
    const selection = turnQuirePageAnswerRects([page], { ranges: [{ rect: { x: 96, y: 116, width: 50, height: 20 } }] });
    expect(selection.ranges[0]!.rect).toEqual({ x: 658, y: 96, width: 20, height: 50 });
    expect(turnQuirePageAnswerRects([{ ...page, writingMode: undefined }], caret)).toBe(caret);
  });

  it("moves along the line with down and up and between lines with left and right", () => {
    const pages = [{ ...page, range: { from: 0, to: 50 } }];
    expect(["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home"].map((key) => turnQuirePageArrowKey(() => pages, 10, key)))
      .toEqual(["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home"]);
    expect(turnQuirePageArrowKey(() => pages, 80, "ArrowDown")).toBe("ArrowDown");
  });
});

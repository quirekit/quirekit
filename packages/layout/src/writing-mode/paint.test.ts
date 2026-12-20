import { describe, expect, it } from "vitest";
import type { QuireDisplayCommand, QuireTextCommand } from "@quirekit/renderer";
import type { QuireTextFragment } from "../text/types";
import { prepareQuireUprightPaintNodes, standQuireUprightCommands, wrapQuireWritingModeCommands } from "./paint";

/**
 * Creates a logical fragment with one caret stop per UTF-16 unit, 16px apart.
 *
 * @param text - Fragment text.
 * @returns Text fragment starting at document position 10.
 */
function fragment(text: string): QuireTextFragment {
  return {
    id: "f", text, range: { from: 10, to: 10 + text.length }, rect: { x: 100, y: 20, width: text.length * 16, height: 20 },
    font: "16px serif", lineHeight: 20, baseline: 36,
    caretStops: [...Array(text.length + 1).keys()].map((index) => ({ position: { pos: 10 + index }, localX: index * 16 }))
  };
}

describe("upright vertical paint", () => {
  it("splits upright clusters out of a run and keeps Latin text together", () => {
    const [node] = prepareQuireUprightPaintNodes([{ textFragments: [fragment("AB年，")] }], "vertical-rl");
    expect(node!.textFragments!.map(({ text, range, rect }) => [text, range.from, range.to, rect.x, rect.width])).toEqual([
      ["AB", 10, 12, 100, 32], ["年", 12, 13, 132, 16], ["︐", 13, 14, 148, 16]
    ]);
  });

  it("leaves sideways content untouched", () => {
    const nodes = [{ textFragments: [fragment("年年")] }];
    expect(prepareQuireUprightPaintNodes(nodes, "sideways-rl")).toBe(nodes);
  });

  it("turns logical content into the cell and stands upright glyphs back up", () => {
    const text = (value: string, x: number): QuireTextCommand => ({
      id: value, kind: "text", text: value, origin: { x, y: 36 }, rect: { x, y: 20, width: 16, height: 20 },
      font: "16px serif", fillStyle: "#000"
    });
    const physical = { x: 0, y: 0, width: 40, height: 200 };
    const [clip] = wrapQuireWritingModeCommands("cell", physical, "vertical-rl", [text("年", 0), text("A", 16)]);
    expect(clip).toMatchObject({ kind: "clip", rect: { x: 0, y: 0, width: 200, height: 40 }, visualBounds: physical,
      transform: { a: 0, b: 1, c: -1, d: 0, e: 40, f: 0 } });
    const inner = (clip as Extract<QuireDisplayCommand, { kind: "clip" }>).commands;
    expect(inner[0]).toMatchObject({ kind: "clip", transform: { a: 0, b: -1, c: 1, d: 0 } });
    expect(inner[1]).toMatchObject({ kind: "text", text: "A" });
  });

  it("keeps an upright glyph in its column when spacing before Western text follows it", () => {
    const text = (width: number): QuireTextCommand => ({
      id: "年", kind: "text", text: "年", origin: { x: 100, y: 36 }, rect: { x: 100, y: 20, width, height: 20 },
      font: "16px serif", fillStyle: "#000"
    });
    const stand = (width: number) => (standQuireUprightCommands([text(width)])[0] as Extract<QuireDisplayCommand, { kind: "clip" }>).rect;
    expect(stand(20)).toEqual(stand(16));
  });
});

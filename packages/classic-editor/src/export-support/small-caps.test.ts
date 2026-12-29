import { describe, expect, it } from "vitest";
import type { QuireDisplayList } from "@quirekit/renderer";
import { expandClassicEditorSmallCaps } from "./small-caps";

/** Measures 10 px per capital and 7 px per small capital, like a synthesized face. */
const measurer = {
  measureText: (text: string) => ({ width: Array.from(text).reduce((sum, ch) => sum + (ch.toUpperCase() === ch ? 10 : 7), 0) })
};

describe("small-caps export expansion", () => {
  it("draws lowercase letters as reduced capitals at the canvas's prefix offsets", () => {
    const list: QuireDisplayList = { bounds: { x: 0, y: 0, width: 100, height: 20 }, commands: [{
      kind: "clip", id: "clip", rect: { x: 0, y: 0, width: 100, height: 20 }, commands: [{
        kind: "text", id: "name", text: "Chen", font: "italic small-caps 20px \"Noto Serif SC\"", fillStyle: "#000",
        rect: { x: 5, y: 0, width: 33, height: 20 }, origin: { x: 5, y: 16 }, letterSpacing: 1, range: { from: 3, to: 7 }
      }]
    }] } as QuireDisplayList;
    const clip = expandClassicEditorSmallCaps(list, measurer as never).commands[0] as unknown as { commands: readonly Record<string, unknown>[] };
    expect(clip.commands.map(({ text, font, rect, origin, range }) => ({ text, font, rect, origin, range }))).toEqual([
      { text: "C", font: "italic 20px \"Noto Serif SC\"", rect: { x: 5, y: 0, width: 11, height: 20 }, origin: { x: 5, y: 16 }, range: { from: 3, to: 4 } },
      { text: "HEN", font: "italic 14px \"Noto Serif SC\"", rect: { x: 16, y: 0, width: 22, height: 20 }, origin: { x: 16, y: 16 }, range: { from: 4, to: 7 } }
    ]);
  });

  it("places unkerned pieces by each letter's own advance", () => {
    const kerned = { measureText: (text: string) => ({ width: text.length * 10 - (text.length - 1) * 2 }) };
    /** @param kerning - Kerning state. @returns Left edges of the pieces. */
    const starts = (kerning?: boolean) => expandClassicEditorSmallCaps({ bounds: { x: 0, y: 0, width: 100, height: 20 }, commands: [{ kind: "text", id: "name", text: "AVa",
      font: "small-caps 20px serif", fillStyle: "#000", rect: { x: 0, y: 0, width: 30, height: 20 }, origin: { x: 0, y: 16 }, kerning }] } as QuireDisplayList, kerned as never)
      .commands.map(command => command.kind === "text" ? command.rect.x : undefined);
    expect(starts()).toEqual([0, 18]);
    expect(starts(false)).toEqual([0, 20]);
  });

  it("keeps lists without small capitals untouched", () => {
    const list: QuireDisplayList = { bounds: { x: 0, y: 0, width: 1, height: 1 }, commands: [] };
    expect(expandClassicEditorSmallCaps(list, measurer as never)).toBe(list);
  });
});

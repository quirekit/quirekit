import { describe, expect, it } from "vitest";
import type { QuireDisplayCommand } from "@quirekit/renderer";
import { appendInvisibleCharacterCommands } from "./invisible-characters";

// A4 portrait with 96px margins: the physical body is 602 × 931, the logical body 931 × 602.
const page = { pageIndex: 0, range: { from: 0, to: 20 }, pageRect: { x: 0, y: 0, width: 794, height: 1123 },
  bodyRect: { x: 96, y: 96, width: 931, height: 602 }, writingMode: "vertical-rl" as const };
const mark = { decorationId: "invisible:p:9:¶", range: { from: 9, to: 9 }, rect: { x: 300, y: 96, width: 7, height: 30 },
  baseline: 117, text: "¶", pageBreak: false, font: "normal 400 12.8px sans-serif", color: "#656e7d", opacity: 0.68 };

describe("invisible character commands", () => {
  it("turns a paragraph mark with its line on a vertical page", () => {
    const commands: QuireDisplayCommand[] = [];
    appendInvisibleCharacterCommands(commands, mark, [page]);
    expect(commands).toHaveLength(1);
    expect(commands[0]).toMatchObject({ kind: "clip", transform: { a: 0, b: 1, c: -1, d: 0 } });
  });

  it("paints the mark in place on a horizontal page", () => {
    const commands: QuireDisplayCommand[] = [];
    const { writingMode: _, ...horizontal } = page;
    appendInvisibleCharacterCommands(commands, mark, [horizontal]);
    expect(commands).toMatchObject([{ kind: "text", text: "¶", rect: mark.rect }]);
  });
});

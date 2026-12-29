import { describe, expect, it } from "vitest";
import { measureQuireTableIntrinsicContent, measureQuireTableIntrinsicWidth, quireTableIntrinsicInlineSize, type QuireTableIntrinsicBlock } from "./intrinsic";
import type { QuireTableLayoutInput } from "../types";

const measurer = { measureText: (text: string) => ({ width: text.length * 10 }) };

/**
 * @param blocks - Cell content.
 * @returns Least and unwrapped width without the rounding allowance.
 */
function measure(...blocks: readonly QuireTableIntrinsicBlock[]): readonly number[] {
  const { minContentWidth, maxContentWidth } = measureQuireTableIntrinsicContent(blocks, measurer);
  return [Math.floor(minContentWidth), Math.floor(maxContentWidth)];
}

/**
 * @param text - Logical text.
 * @param overrides - Further block fields.
 * @returns Text block without shaped geometry.
 */
function textBlock(text: string, overrides: Partial<QuireTableIntrinsicBlock> = {}): QuireTableIntrinsicBlock {
  return { textRuns: [{ text, range: { from: 0, to: text.length }, font: "16px test", marks: [] }], ...overrides };
}

describe("intrinsic cell content", () => {
  it("separates the longest unbreakable word from the unwrapped line", () => {
    expect(measure(textBlock("alpha beta"))).toEqual([50, 100]);
    expect(measure(textBlock("你好世界"))).toEqual([10, 40]);
    expect(measure(textBlock("a\nlong", { children: [textBlock("widest-word")] }))).toEqual([70, 110]);
  });

  it("adds paragraph indents, except those of an empty paragraph", () => {
    const inlineContentWidth = quireTableIntrinsicInlineSize - 30;
    expect(measure(textBlock("alpha beta", { inlineContentWidth }))).toEqual([80, 130]);
    expect(measure({ textRuns: [], inlineContentWidth })).toEqual([0, 0]);
  });

  it("counts inline objects as unbreakable", () => {
    const picture = { ...textBlock("\uFFFC").textRuns![0]!, replacement: { sourceAnchorId: "p", inlineSize: 200, blockSize: 50 } };
    expect(measure({ textRuns: [picture, ...textBlock("ab").textRuns!] })).toEqual([200, 220]);
  });

  it("reads the unwrapped width from shaped lines without the list marker", () => {
    const fragment = (from: number, to: number, x: number, width: number) =>
      ({ range: { from, to }, rect: { x, y: 0, width, height: 20 } }) as NonNullable<QuireTableIntrinsicBlock["textFragments"]>[number];
    expect(measure(textBlock("abcd", { textFragments: [fragment(0, 0, 0, 90), fragment(0, 2, 30, 25), fragment(2, 4, 55, 45)] }))).toEqual([40, 70]);
  });

  it("asks a cell for what the columns of a nested table need", () => {
    const column = (index: number) => ({ id: `c${index}`, columnIndex: index, width: { value: 300, unit: "px" as const } });
    const cell = (index: number) => ({ id: `cell${index}`, gridRect: { startRow: 0, rowSpan: 1, startColumn: index, columnSpan: 1 },
      preferredWidth: null, cellMargins: null, borders: null, styleBorders: null });
    const zero = { value: 0, unit: "px" as const };
    const input = {
      source: { layoutMode: "auto-fit", preferredWidth: null, columns: [column(0), column(1)], semanticCells: [cell(0), cell(1)], rows: [{}],
        cellSpacing: null, borders: { top: null, right: null, bottom: null, left: null, insideH: null, insideV: null }, defaultCellMargins: { top: zero, right: zero, bottom: zero, left: zero } },
      constraints: { rect: { x: 0, y: 0, width: 0, height: 0 }, defaultRowHeight: 20, defaultCellPadding: 0, defaultBorderWidth: 0 },
      cellInlineMetrics: new Map([["cell0", { minContentWidth: 40, maxContentWidth: 100 }], ["cell1", { minContentWidth: 20, maxContentWidth: 50 }]])
    } as unknown as QuireTableLayoutInput;
    expect(measureQuireTableIntrinsicWidth(input)).toEqual({ minContentWidth: 60, maxContentWidth: 150 });
    expect(measureQuireTableIntrinsicWidth({ ...input, source: { ...input.source, layoutMode: "fixed" } })).toEqual({ minContentWidth: 0, maxContentWidth: 600 });
  });
});

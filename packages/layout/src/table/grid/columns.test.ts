import { describe, expect, it } from "vitest";
import type { QuireTableGridCellConstraint } from "../types";
import { collectQuireTableAutoFitColumns, resolveQuireTableAutoFitWidths } from "./columns";

/** Text width of the A4 page the tables were measured on, in twips. */
const room = 9026;
/** Least width of a cell holding one letter. */
const letterWidth = 350;
/** Least width of a cell holding one long word. */
const wordWidth = 4166;

/**
 * @param startColumn - Covered column.
 * @param minWidth - Least width of its content.
 * @param maxWidth - Unwrapped width of its content.
 * @param declared - Declared width or share.
 * @returns One-column constraint.
 */
function cell(startColumn: number, minWidth: number, maxWidth: number, declared: Partial<QuireTableGridCellConstraint> = {}): QuireTableGridCellConstraint {
  return { id: `${startColumn}`, startColumn, columnSpan: 1, minWidth, maxWidth, ...declared };
}

/** @param preferredWidth - Declared width in twips. @returns Declaration. */
const px = (preferredWidth: number) => ({ preferredWidth });
/** @param preferredShare - Declared share of the table. @returns Declaration. */
const share = (preferredShare: number) => ({ preferredShare });
/** @param column - Covered column. @param declared - Declaration. @returns Cell holding one letter. */
const letter = (column: number, declared?: Partial<QuireTableGridCellConstraint>) => cell(column, letterWidth, letterWidth, declared);

/**
 * Compares with widths measured in a PDF exported by Word, in twips.
 * @param cells - Cells of the table.
 * @param declaredWidth - Declared table width.
 * @param word - Column widths in Word.
 */
function check(cells: readonly QuireTableGridCellConstraint[], declaredWidth: number | null, word: readonly number[]): void {
  const widths = resolveQuireTableAutoFitWidths(collectQuireTableAutoFitColumns(cells, word.map(() => null)), { declaredWidth, room });
  expect(widths).toHaveLength(word.length);
  widths.forEach((width, index) => expect(Math.abs(width - word[index]!), `${widths} in Word ${word}`).toBeLessThan(25));
}

describe("auto-fit columns measured in Word", () => {
  it("grows a table for a long word up to its room", () => {
    const word = (width: number) => cell(0, wordWidth, wordWidth, px(width));
    check([word(3000), letter(1, px(3000))], null, [4166, 3000]);
    check([word(3000), letter(1, px(3000)), letter(2, px(3026))], null, [4166, 2415, 2433]);
    check([word(6000), letter(1, px(6000))], null, [5270, 3744]);
    check([word(3000), letter(1, px(3000))], 6000, [4166, 1834]);
    check([word(1500), letter(1, px(1500))], 3000, [4166, 351]);
  });

  it("shrinks declared widths to the room and grows them to the table's", () => {
    check([letter(0, px(5500)), letter(1, px(5500))], null, [4507, 4507]);
    check([letter(0, px(3000)), letter(1, px(3000))], 8000, [4000, 4000]);
    check([letter(0, px(5000)), letter(1, px(5000))], 10000, [5000, 5000]);
  });

  it("gives cells without a width what the others leave", () => {
    check([letter(0, px(3000)), cell(1, 696, 8616)], null, [3000, 6014]);
    check([letter(0, px(3000)), cell(1, 921, 921)], 8000, [3000, 5002]);
    check([cell(0, 605, 605), cell(1, 816, 816)], null, [605, 816]);
    check([cell(0, 696, 8616), cell(1, 696, 17016)], null, [3187, 5827]);
  });

  it("takes shares of the whole table", () => {
    check([letter(0, share(0.3)), letter(1, share(0.7))], 6000, [1800, 4200]);
    check([letter(0, share(0.5)), letter(1, px(3000))], null, [3000, 3000]);
    check([cell(0, wordWidth, wordWidth, share(0.2)), letter(1, share(0.8))], 7220, [4166, 3048]);
  });

  it("widens the columns under a spanning cell", () => {
    const across = (minWidth: number, maxWidth: number, declared?: Partial<QuireTableGridCellConstraint>) =>
      ({ ...cell(0, minWidth, maxWidth, declared), columnSpan: 2 });
    check([letter(0, px(1000)), letter(1, px(2000)), letter(2, px(3000)), across(letterWidth, letterWidth, px(4000))], null, [998, 3000, 3000]);
    check([cell(0, 605, 605), cell(1, 921, 921), letter(2), across(900, 6686)], null, [2650, 4036, 351]);
  });

  it("cuts words wider than the room", () => {
    const columns = collectQuireTableAutoFitColumns([cell(0, 16000, 16000, px(3000)), letter(1, px(3000))], [null, null]);
    expect(resolveQuireTableAutoFitWidths(columns, { declaredWidth: null, room })).toEqual([room - letterWidth, letterWidth]);
  });

  it("reads the grid only where cells reach across a column", () => {
    const columns = collectQuireTableAutoFitColumns([{ ...letter(0, px(6000)), columnSpan: 2 }], [2000, 4000]);
    expect(resolveQuireTableAutoFitWidths(columns, { declaredWidth: null, room })).toEqual([2000, 4000]);
  });
});

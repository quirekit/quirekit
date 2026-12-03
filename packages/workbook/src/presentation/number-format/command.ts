import { Type } from "typebox";
import type { WorkbookPasteOptions } from "../../commands/cell/types";
import { defineWorkbookCommand } from "../../commands/definition";
import type { WorkbookTableReader } from "../../data/assembly/types";
import { visibleWorkbookRowRanges } from "../../data/visibility";
import type { WorkbookAddress, WorkbookRange } from "../../model/types";
import { isWorkbookGeneralNumberFormat, stepWorkbookGeneralDecimal, stepWorkbookNumberFormat } from "./decimal";

/** More or fewer precision digits on each eligible cell's existing numeric format. */
export const adjustDecimalPlaces = defineWorkbookCommand({
  description: "Increase or decrease display precision by one digit for each numeric format in the target range. Preserves values, formulas, currencies, percentages and scientific exponents. General uses the numeric value's current precision. Skips dates, times, text, fractions, filtered-out rows and covered merged cells.",
  target: "range", category: "Format",
  params: Type.Object({ delta: Type.Union([Type.Literal(-1), Type.Literal(1)]) }, { additionalProperties: false }),
  run({ adjustDecimals }, { delta }) { adjustDecimals(delta); }
});

/** @param target - Bounded command region. @param delta - One more or fewer digit.
 * @param filter - Filter state in the current draft. @param reader - Effective formats and calculated values.
 * @param skip - Cells under a merge or special entry/display rule.
 * @returns Sparse style-only edit for the exact eligible cells. */
export function workbookDecimalPaste(target: WorkbookRange, delta: -1 | 1, filter: readonly number[],
  reader: Pick<WorkbookTableReader, "format" | "result">, skip: (address: WorkbookAddress) => boolean): WorkbookPasteOptions | undefined {
  const rowOffsets: number[] = [], indexes: (number | null)[][] = [], styles: { numberFormat: string }[] = [];
  const palette = new Map<string, number>();
  const steps = new Map<string, string | undefined>();

  /** @param address - Current cell. @returns A style palette index, or null when no edit is needed. */
  function cellStyle(address: WorkbookAddress): number | null {
    if (skip(address)) return null;
    const code = reader.format(address)?.numberFormat ?? "General";
    let next: string | undefined;
    if (isWorkbookGeneralNumberFormat(code)) {
      const result = reader.result(address);
      if (result.status === "value" && typeof result.value === "number") next = stepWorkbookGeneralDecimal(result.value, delta);
    } else {
      if (!steps.has(code)) steps.set(code, stepWorkbookNumberFormat(code, delta));
      next = steps.get(code);
    }
    if (!next) return null;
    const saved = palette.get(next);
    if (saved !== undefined) return saved;
    const index = styles.length;
    styles.push({ numberFormat: next });
    palette.set(next, index);
    return index;
  }

  // Preserve original coordinates across filtered gaps, and make the normal writer check only the actual destinations.
  for (const block of visibleWorkbookRowRanges(target, filter)) {
    for (let row = block.startRow; row <= block.endRow; row++) {
      const columns = Array.from({ length: target.endColumn - target.startColumn + 1 }, (_, offset) =>
        cellStyle({ sheetId: target.sheetId, row, column: target.startColumn + offset }));
      if (columns.some(index => index !== null)) {
        rowOffsets.push(row - target.startRow);
        indexes.push(columns);
      }
    }
  }
  if (styles.length) return { rowOffsets, formats: { styles, indexes } };
}

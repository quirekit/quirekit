import type { WorkbookAddress, WorkbookAppearance, WorkbookRangeOrder } from "@quirekit/workbook";

/** @param prior - Sources mounted before sorting. @param current - Sources at the published revision.
 * @param orders - Record permutations in worksheet coordinates. @param write - Updates an affected cell's effective style.
 * Includes imported styles on empty cells, which are independent of the authored cell patch. */
export function replayGridOrderStyles(prior: WorkbookAppearance | undefined, current: WorkbookAppearance | undefined,
  orders: readonly WorkbookRangeOrder[], write: (address: WorkbookAddress) => void): void {
  for (const { sheetId, axis, startRow, endRow, startColumn, endColumn, destinations } of orders) {
    const before = prior?.sheets.get(sheetId)?.cellStyles;
    const after = current?.sheets.get(sheetId)?.cellStyles;
    if (!before || !after) continue;
    const across = axis === "column";
    const first = across ? startColumn : startRow;
    const lanes = across ? { start: startRow, end: endRow } : { start: startColumn, end: endColumn };
    // Every moved source is also a destination. Compare final style slots only within the changed records.
    for (const [offset, destination] of destinations.entries()) {
      const index = first + offset;
      if (index === destination || !across && !before[index] && !after[index]) continue;
      for (let lane = lanes.start; lane <= lanes.end; lane++) {
        const row = across ? lane : index, column = across ? index : lane;
        if (before[row]?.[column] !== after[row]?.[column]) write({ sheetId, row, column });
      }
    }
  }
}

import { firstWorkbookRowAtOrAfter, formatWorkbookRange, mapWorkbookConditionalFormulas, rebaseWorkbookFormula,
  workbookConditionalUsesRelativeFormula, type WorkbookCommandCall, type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import type { GridClipboardRule, GridClipboardSource } from "./types";

/** @param workbook - Rule authority. @param range - Source rectangle before filtering.
 * @param source - Coordinates included in the copy. @returns Rule portions visible in the captured matrix. */
export function captureClipboardRules(workbook: WorkbookSession, range: WorkbookRange, source: GridClipboardSource): GridClipboardRule[] {
  return workbook.conditionalFormats(range.sheetId, range).flatMap(rule => {
    const ranges = rule.ranges.flatMap(item => {
      const startRow = firstWorkbookRowAtOrAfter(source.rows, item.startRow);
      const endRow = firstWorkbookRowAtOrAfter(source.rows, item.endRow + 1) - 1;
      const startColumn = Math.max(item.startColumn, range.startColumn) - source.startColumn;
      const endColumn = Math.min(item.endColumn, range.endColumn) - source.startColumn;
      return startRow <= endRow && startColumn <= endColumn ? [{ startRow, endRow, startColumn, endColumn }] : [];
    });
    const first = ranges[0];
    if (!first) return [];
    const anchor = rule.ranges[0]!;
    const predicate = workbookConditionalUsesRelativeFormula(rule.predicate)
      ? mapWorkbookConditionalFormulas(rule.predicate, formula => rebaseWorkbookFormula(formula,
        source.rows[first.startRow]! - anchor.startRow, source.startColumn + first.startColumn - anchor.startColumn))
      : rule.predicate;
    return [{ ranges, predicate, style: rule.style, stopIfTrue: rule.stopIfTrue }];
  });
}

/** @param rules - Clipboard rules in descending precedence. @param target - Contiguous paste rectangle.
 * @param source - Physical coordinates when the clipboard was created by copying.
 * @returns Instructions preserving source precedence over existing rules while keeping those rules available. */
export function pasteClipboardRules(rules: readonly GridClipboardRule[], target: WorkbookRange, source?: GridClipboardSource): WorkbookCommandCall[] {
  return [...rules].reverse().map(({ ranges, predicate, style, stopIfTrue }) => {
    const locations = ranges.map(range => {
      const { startRow, endRow, startColumn, endColumn } = range;
      if (![startRow, endRow, startColumn, endColumn].every(Number.isSafeInteger) || startRow < 0 || startColumn < 0
        || endRow < startRow || endColumn < startColumn || endRow > target.endRow - target.startRow
        || endColumn > target.endColumn - target.startColumn) throw new Error("剪贴板中的条件格式超出粘贴范围。");
      return formatWorkbookRange({ sheetId: target.sheetId, startRow: target.startRow + startRow, endRow: target.startRow + endRow,
        startColumn: target.startColumn + startColumn, endColumn: target.startColumn + endColumn });
    });
    const first = ranges[0];
    const originalRow = first && source?.rows[first.startRow];
    const condition = first && source && Number.isSafeInteger(originalRow)
      ? mapWorkbookConditionalFormulas(predicate, formula => rebaseWorkbookFormula(formula,
        target.startRow + first.startRow - originalRow!, target.startColumn - source.startColumn))
      : predicate;
    return { name: "setConditionalFormat", target, params: { predicate: condition, style, stopIfTrue, ranges: locations } };
  });
}

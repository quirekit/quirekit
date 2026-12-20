import { firstWorkbookRowAtOrAfter, formatWorkbookRange, mapWorkbookConditionalFormulas, maximumWorkbookConditionalFormats,
  maximumWorkbookConditionalRanges, rebaseWorkbookFormula,
  workbookConditionalUsesRelativeFormula, type WorkbookCommandCall, type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import type { GridClipboardRule, GridClipboardSource } from "./types";

/** @param workbook - Rule authority. @param range - Source rectangle before filtering.
 * @param source - Coordinates included in the copy. @returns Rule portions visible in the captured matrix. */
export function captureClipboardRules(workbook: WorkbookSession, range: WorkbookRange, source: GridClipboardSource): GridClipboardRule[] {
  return workbook.conditionalFormats(range.sheetId, range).flatMap(rule => {
    const ranges = rule.ranges.flatMap(item => {
      const startRow = firstWorkbookRowAtOrAfter(source.rows, item.startRow);
      const endRow = firstWorkbookRowAtOrAfter(source.rows, item.endRow + 1) - 1;
      const startColumn = source.columns ? firstWorkbookRowAtOrAfter(source.columns, item.startColumn)
        : Math.max(item.startColumn, range.startColumn) - source.startColumn;
      const endColumn = source.columns ? firstWorkbookRowAtOrAfter(source.columns, item.endColumn + 1) - 1
        : Math.min(item.endColumn, range.endColumn) - source.startColumn;
      return startRow <= endRow && startColumn <= endColumn ? [{ startRow, endRow, startColumn, endColumn }] : [];
    });
    const first = ranges[0];
    if (!first) return [];
    const anchor = rule.ranges[0]!;
    const predicate = workbookConditionalUsesRelativeFormula(rule.predicate)
      ? mapWorkbookConditionalFormulas(rule.predicate, formula => rebaseWorkbookFormula(formula,
        source.rows[first.startRow]! - anchor.startRow, (source.columns?.[first.startColumn] ?? source.startColumn + first.startColumn) - anchor.startColumn))
      : rule.predicate;
    return [{ ranges, predicate, style: rule.style, stopIfTrue: rule.stopIfTrue }];
  });
}

/** @param rules - Clipboard rules in descending precedence. @param target - Contiguous paste rectangle.
 * @param height - Rows per copy. @param width - Columns per copy.
 * @param source - Physical coordinates when the clipboard was created by copying.
 * @returns Instructions preserving source precedence over existing rules while keeping those rules available. */
export function pasteClipboardRules(rules: readonly GridClipboardRule[], target: WorkbookRange, height: number, width: number,
  source?: GridClipboardSource): WorkbookCommandCall[] {
  if (rules.length > maximumWorkbookConditionalFormats) throw new Error("复制的条件格式过多，请缩小选区。");
  return [...rules].reverse().map(({ ranges, predicate, style, stopIfTrue }) => {
    const locations: string[] = [];
    for (const range of ranges) {
      const { startRow, endRow, startColumn, endColumn } = range;
      if (![startRow, endRow, startColumn, endColumn].every(Number.isSafeInteger) || startRow < 0 || startColumn < 0
        || endRow < startRow || endColumn < startColumn || endRow >= height || endColumn >= width) {
        throw new Error("剪贴板中的条件格式超出粘贴范围。");
      }
      // Keep one shared rule with the original first-cell anchor. Coalesce adjacent copies along fully covered axes.
      const fullHeight = startRow === 0 && endRow === height - 1;
      const fullWidth = startColumn === 0 && endColumn === width - 1;
      for (let row = target.startRow; row <= target.endRow; row += height) {
        for (let column = target.startColumn; column <= target.endColumn; column += width) {
          if (locations.length >= maximumWorkbookConditionalRanges) throw new Error("复制的条件格式过多，请缩小选区。");
          locations.push(formatWorkbookRange({ sheetId: target.sheetId,
            startRow: row + startRow, endRow: fullHeight ? target.endRow : row + endRow,
            startColumn: column + startColumn, endColumn: fullWidth ? target.endColumn : column + endColumn }));
          if (fullWidth) break;
        }
        if (fullHeight) break;
      }
    }
    const first = ranges[0];
    const originalRow = first && source?.rows[first.startRow];
    const condition = first && source && Number.isSafeInteger(originalRow)
      ? mapWorkbookConditionalFormulas(predicate, formula => rebaseWorkbookFormula(formula,
        target.startRow + first.startRow - originalRow!, target.startColumn + first.startColumn - (source.columns?.[first.startColumn] ?? source.startColumn + first.startColumn)))
      : predicate;
    return { name: "setConditionalFormat", target, params: { predicate: condition, style, stopIfTrue, ranges: locations } };
  });
}

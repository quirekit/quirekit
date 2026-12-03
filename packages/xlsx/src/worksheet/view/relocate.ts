import type { Element } from "@xmldom/xmldom";
import { formatWorkbookRange, mapWorkbookRange, type WorkbookAxisSplice, type WorkbookRange } from "@quirekit/workbook";
import { child, children } from "../../opc/xml";
import { primaryXlsxWorksheetView, xlsxViewReferences, xlsxWorksheetViews } from "./coordinates";
import { readXlsxFrozenPanes } from "./read";

/** @param root - Imported worksheet. @returns Reason its saved views cannot yet be structurally changed. */
export function worksheetViewRestriction(root: Element): string | undefined {
  const primary = primaryXlsxWorksheetView(root);
  for (const view of xlsxWorksheetViews(root)) {
    if (child(view, "pane") && (view !== primary || !readXlsxFrozenPanes(view))) return "未支持的冻结或拆分窗格";
    try {
      xlsxViewReferences(view, "topLeftCell", "");
      for (const selection of children(view, "selection")) {
        xlsxViewReferences(selection, "activeCell", "");
        xlsxViewReferences(selection, "sqref", "");
      }
    } catch { return "工作表视图位置"; }
  }
}

/** @param range - Original cell or interval. @param splice - Position change.
 * @returns First surviving cell, or the first cell at the removed axis position. */
function anchor(range: WorkbookRange, splice: WorkbookAxisSplice): WorkbookRange {
  const mapped = mapWorkbookRange(range, splice);
  const row = mapped?.startRow ?? (splice.axis === "row" ? splice.index : range.startRow);
  const column = mapped?.startColumn ?? (splice.axis === "column" ? splice.index : range.startColumn);
  return { sheetId: splice.sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
}

/** @param root - Worksheet whose content has moved. @param splice - Same change in the saved view coordinate space. */
export function relocateWorksheetViews(root: Element, splice: WorkbookAxisSplice): void {
  for (const view of xlsxWorksheetViews(root)) {
    const corner = xlsxViewReferences(view, "topLeftCell", splice.sheetId)[0];
    // The canonical view writer rebases the primary pane from the same sheet-level transaction.
    if (corner && !child(view, "pane")) view.setAttribute("topLeftCell", formatWorkbookRange(anchor(corner, splice)));
    for (const selection of children(view, "selection")) {
      const selections = xlsxViewReferences(selection, "sqref", splice.sheetId);
      const active = xlsxViewReferences(selection, "activeCell", splice.sheetId)[0] ?? selections[0];
      if (!active) continue;
      const mapped = selections.map(range => mapWorkbookRange(range, splice)).filter(range => range !== null);
      let focus = anchor(active, splice);
      let index = mapped.findIndex(range => focus.startRow >= range.startRow && focus.startRow <= range.endRow
        && focus.startColumn >= range.startColumn && focus.startColumn <= range.endColumn);
      if (index < 0) {
        const first = mapped[0];
        if (first) focus = { ...first, endRow: first.startRow, endColumn: first.startColumn };
        else mapped.push(focus);
        index = 0;
      }
      selection.setAttribute("activeCell", formatWorkbookRange(focus));
      selection.setAttribute("sqref", mapped.map(formatWorkbookRange).join(" "));
      selection.removeAttribute("activeCellId");
      if (index > 0) selection.setAttribute("activeCellId", String(index));
    }
  }
}

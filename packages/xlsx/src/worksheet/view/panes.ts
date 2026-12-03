import type { Element } from "@xmldom/xmldom";
import { formatWorkbookColumn, type WorkbookFrozenPanes, type WorkbookViewAnchor, type WorkbookWorksheetView } from "@quirekit/workbook";
import { child, children, spreadNs } from "../../opc/xml";
import { xlsxViewCell } from "./coordinates";

/** @param point - Logical viewport coordinate. @returns Native cell reference. */
function cellRef(point: WorkbookViewAnchor): string {
  return formatWorkbookColumn(point.column) + (point.row + 1);
}

/** @param settings - Saved view. @returns Whether the view has a frozen region. */
function isFrozen(settings: WorkbookWorksheetView): boolean {
  return settings.freeze.rows > 0 || settings.freeze.columns > 0;
}

/** @param cell - Primary cell. @param freeze - Frozen prefix on each axis.
 * @returns Its SpreadsheetML pane name, including the normalized single-axis names. */
function paneForCell(cell: WorkbookViewAnchor, { rows, columns }: WorkbookFrozenPanes): string {
  const side = columns > 0 && cell.column >= columns ? "Right" : "Left";
  return (rows > 0 && cell.row >= rows ? "bottom" : "top") + side;
}

/** @param node - Saved active selection. @param fallback - First scrolling cell.
 * @returns Restorable cell for the rebuilt pane partition. */
function activeCell(node: Element | undefined, fallback: WorkbookViewAnchor): WorkbookViewAnchor {
  if (!node) return fallback;
  try { return xlsxViewCell(node, "activeCell") ?? fallback; }
  catch { return fallback; }
}

/** @param worksheetView - Editable saved view. @param before - Previous settings. @param after - Committed settings. */
export function writeXlsxPane(worksheetView: Element, before: WorkbookWorksheetView, after: WorkbookWorksheetView): void {
  const oldPane = child(worksheetView, "pane");
  const { rows, columns } = after.freeze;
  const body = after.scrollAnchor ?? { row: rows, column: columns };
  const frozen = isFrozen(after);
  if (!frozen && after.scrollAnchor) worksheetView.setAttribute("topLeftCell", cellRef(after.scrollAnchor));
  else worksheetView.removeAttribute("topLeftCell");
  if (!frozen && !oldPane) return;

  // A body scroll can change independently of the pane partition and its saved selections.
  if (oldPane && frozen && rows === before.freeze.rows && columns === before.freeze.columns) {
    oldPane.setAttribute("topLeftCell", cellRef(body));
    return;
  }

  const document = worksheetView.ownerDocument!;
  const selections = children(worksheetView, "selection");
  const oldActive = oldPane?.getAttribute("activePane") || "topLeft";
  const selected = selections.find(selection => (selection.getAttribute("pane") || "topLeft") === oldActive) ?? selections[0];
  const cell = activeCell(selected, body);
  for (const selection of selections) if (selection !== selected) worksheetView.removeChild(selection);

  const selection = selected ?? document.createElementNS(spreadNs, "selection");
  const reference = cellRef(cell);
  selection.setAttribute("activeCell", reference);
  if (!selected?.getAttribute("sqref")) selection.setAttribute("sqref", reference);
  const afterSelections = children(worksheetView).find(node => ["pivotSelection", "extLst"].includes(node.localName ?? ""));
  if (!selected) worksheetView.insertBefore(selection, afterSelections ?? null);
  if (oldPane) worksheetView.removeChild(oldPane);
  if (!frozen) {
    selection.removeAttribute("pane");
    return;
  }

  const pane = document.createElementNS(spreadNs, "pane");
  const name = paneForCell(cell, after.freeze);
  if (columns > 0) pane.setAttribute("xSplit", String(columns));
  if (rows > 0) pane.setAttribute("ySplit", String(rows));
  pane.setAttribute("topLeftCell", cellRef(body));
  pane.setAttribute("activePane", name);
  pane.setAttribute("state", "frozen");
  selection.setAttribute("pane", name);
  worksheetView.insertBefore(pane, selection);
}

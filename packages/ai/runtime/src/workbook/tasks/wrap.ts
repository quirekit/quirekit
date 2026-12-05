import { formatWorkbookColumn, type WorkbookCandidate, type WorkbookCellRead } from "@quirekit/workbook";
import type { QuireDocumentChange, QuireDocumentTextPiece } from "../../document-sdk/types";
import type { QuireAiWorkbookPort } from "../types";
import { presentWorkbookCell } from "../view";

/** @param workbook - Published visibility authority. @param sheetId - Accepted worksheet.
 * @returns A cell projection for the prose task that skips workbook-hidden cells and keeps page offsets. */
export function createWorkbookWrapCellPresenter(workbook: Pick<QuireAiWorkbookPort, "isCellHidden">, sheetId: string) {
  /** @param cell - Cell at the requested position. @returns Bounded visible text or its hidden marker. */
  return (cell: WorkbookCellRead) => workbook.isCellHidden?.({ sheetId, row: cell.row, column: cell.column })
    ? { address: formatWorkbookColumn(cell.column) + (cell.row + 1), status: "hidden" }
    : presentWorkbookCell(cell, true, 1_800);
}

/** @param source - Original cell text. @param result - Checked result with added line breaks.
 * @returns Text around each new break, or undefined if there was another kind of change. */
function lineBreakPieces(source: string, result: string): readonly QuireDocumentTextPiece[] | undefined {
  const pieces: QuireDocumentTextPiece[] = [];
  let original = 0, start = 0;
  for (let index = 0; index < result.length; index++) {
    if (result[index] === source[original]) { original++; continue; }
    if (result[index] !== "\n") return;
    pieces.push({ kind: "same", text: result.slice(start, index) }, { kind: "inserted", text: "↵" });
    start = index + 1;
  }
  if (!pieces.length || original !== source.length) return;
  pieces.push({ kind: "same", text: result.slice(start) });
  return pieces;
}

/** @param names - Worksheet names at review time. @param candidate - Prepared workbook edit.
 * @returns One readable entry per cell when the review contains every change, otherwise the standard bounded diff. */
export function presentWorkbookWrapChanges(names: ReadonlyMap<string, string>, candidate: WorkbookCandidate): readonly QuireDocumentChange[] | undefined {
  if (candidate.sample.length !== candidate.changedCells) return;
  const changes: QuireDocumentChange[] = [];
  for (const { address, before, after } of candidate.sample) {
    if (before?.kind !== "value" || typeof before.value !== "string" || after?.kind !== "value" || typeof after.value !== "string") return;
    const text = lineBreakPieces(before.value, after.value);
    if (!text) return;
    const section = (names.get(address.sheetId) ?? address.sheetId) + "!" + formatWorkbookColumn(address.column) + (address.row + 1);
    changes.push({ kind: "edited", section, excerpt: before.value, formats: [], text });
  }
  return changes;
}

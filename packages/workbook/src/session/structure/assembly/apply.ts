import { projectWorkbookTableCells } from "../../../data/assembly/cells";
import { workbookTableOutputChart } from "../../../data/assembly/chart";
import type { WorkbookMergeRecipe } from "../../../data/assembly/merge/types";
import type { WorkbookTableAssemblyAction, WorkbookTableAssemblyEffect, WorkbookTableLink, WorkbookTablePlan } from "../../../data/assembly/types";
import { sameWorkbookCell } from "../../../model/cell";
import { WorkbookError } from "../../../model/error";
import { formatWorkbookRange } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookChart } from "../../../presentation/chart/types";
import { sameWorkbookCellFormat } from "../../../presentation/format";
import { sameWorkbookHyperlink } from "../../../presentation/hyperlink/model";
import type { WorkbookHyperlink } from "../../../presentation/hyperlink/types";
import type { WorkbookPositionEdit, WorkbookWorksheetChange } from "../../../structure/types";
import type { createWorkbookOverlay } from "../../overlay";
import type { WorkbookDraftCell, WorkbookDraftSource } from "../../types";
import type { createWorkbookDraftTableReader } from "./reader";
import { applyWorksheetToDraft } from "../worksheet";

/** @param link - Source address or location in a generated table.
 * @param targets - Fully allocated result worksheets. @returns A canonical, internal cell link. */
function reportLink(link: WorkbookTableLink | undefined, targets: ReadonlyMap<string, WorkbookRange>): WorkbookHyperlink | null {
  if (!link) return null;
  if ("sheetId" in link) return { target: { kind: "worksheet", range: link } };
  const { output, ...range } = link;
  const destination = targets.get(output);
  if (!destination) throw new WorkbookError("invalid-input", "The report link does not have a destination table.");
  return { target: { kind: "worksheet", range: {
    sheetId: destination.sheetId,
    startRow: destination.startRow + range.startRow, endRow: destination.startRow + range.endRow,
    startColumn: destination.startColumn + range.startColumn, endColumn: destination.startColumn + range.endColumn
  } } };
}

/** @param overlay - Current isolated workbook draft. @param source - Exceptions and authorization.
 * @param target - Selection or source sheet near which new tables are inserted.
 * @param action - Authored grouping or merge. @param plan - Completed read plan at the same draft revision.
 * @param reader - Source styles and destination cells.
 * @param positions - Earlier position edits. @param scopes - Reversible write scopes.
 * @param worksheetChanges - Directory changes published with the projected cells.
 * @param checkAutomaticWrites - Optional guard for writes made without a separate overwrite review.
 * @returns Actual write effect or undefined when the cells already match. */
export function applyWorkbookTableAssembly(overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource, target: WorkbookRange,
  action: Exclude<WorkbookTableAssemblyAction, { kind: "copyWorksheetTables" }>, plan: WorkbookTablePlan,
  reader: ReturnType<typeof createWorkbookDraftTableReader>, positions: readonly WorkbookPositionEdit[],
  scopes: WorkbookRange[], worksheetChanges: WorkbookWorksheetChange[],
  checkAutomaticWrites?: (writes: readonly WorkbookDraftCell[]) => void): {
    effect?: WorkbookTableAssemblyEffect; inputsChanged: boolean; charts?: readonly WorkbookChart[]; recipe?: WorkbookMergeRecipe;
  } {
  const { preview, outputs, refresh, reconciliationRule } = plan;
  if (!outputs.length) throw new WorkbookError("invalid-input", action.kind === "extractUniqueValues"
    ? "The selected cells have no displayed text to extract." : "There are no eligible rows to split.");
  const overwrite = action.kind === "remergeTables" ? action.options.overwrite
    : action.kind === "copyAdvancedFilterResults" ? action.options.destination.overwrite
      : action.kind === "mergeTables" && action.options.destination?.kind === "range" && action.options.destination.overwrite;
  if (preview.collisions && !overwrite) {
    throw new WorkbookError("invalid-input", `Review and confirm overwrite for ${preview.collisions} existing destination cells.`);
  }
  const targets: WorkbookRange[] = [];
  const locations = new Map<string, WorkbookRange>();
  const writes: WorkbookDraftCell[] = [];
  const settings = action.kind === "remergeTables" ? refresh!.options : action.options;
  const copyFormats = action.kind !== "extractUniqueValues" && (!("copyFormats" in settings) || settings.copyFormats !== false);
  const writeFormats = copyFormats || action.kind === "createForecastReport";
  const linkValues = action.kind === "createSummaryReport" || action.kind === "createForecastReport" ? action.options.contents !== "values"
    : ("contents" in settings && settings.contents === "links");
  const keepHeadings = action.kind === "copyAdvancedFilterResults" && action.options.destination.headers !== undefined;
  let anchor = target.sheetId;
  let changed = false, inputsChanged = false;

  // Allocate all worksheet identities before resolving links between outputs.
  for (const output of outputs) {
    const { name, target: existing, rows, columns } = output.preview;
    let range: WorkbookRange;
    if (existing) {
      const write = keepHeadings ? { ...existing, startRow: existing.startRow + 1 } : existing;
      if (!checkAutomaticWrites && write.startRow <= write.endRow) {
        source.authorize([write]);
        scopes.push(write);
      }
      range = existing;
    } else {
      const newSheetId = action.kind === "showPivotDetails" ? action.options.newSheetId : undefined;
      const change = applyWorksheetToDraft(overlay, source, { kind: "insert", name, newSheetId,
        ...(targets.length === 0 && reconciliationRule && { reconciliationRule }) }, anchor, positions, scopes, true)!;
      anchor = change.sheetId;
      worksheetChanges.push(change);
      range = { sheetId: anchor, startRow: 0, startColumn: 0, endRow: rows - 1, endColumn: columns - 1 };
      changed = true;
    }
    targets.push(Object.freeze(range));
    locations.set(name, range);
  }

  if (!checkAutomaticWrites && preview.cleared?.length) {
    source.authorize(preview.cleared);
    scopes.push(...preview.cleared);
  }

  // Resolve contents and formats before writing cells, including overlapping value outputs.
  for (const [index, output] of outputs.entries()) {
    const range = targets[index]!;
    const { sheetId, startRow, startColumn } = range;
    projectWorkbookTableCells(output, reader, linkValues, copyFormats,
      (row, column, input, format, link) => {
        if (keepHeadings && row === 0) return;
        const address = { sheetId, row: startRow + row, column: startColumn + column };
        const before = overlay.get(address);
        let nextFormat = before.format;
        if (writeFormats) nextFormat = output.preview.target ? reader.replaceFormat(address, format) : format;
        const inputChanged = !sameWorkbookCell(before.input, input);
        const hyperlink = reportLink(link, locations);
        if (!inputChanged && sameWorkbookHyperlink(before.hyperlink, hyperlink) && sameWorkbookCellFormat(before.format, nextFormat)) return;
        inputsChanged ||= inputChanged;
        changed = true;
        writes.push({ address, input, format: nextFormat, hyperlink });
      });
  }
  for (const range of preview.cleared ?? []) {
    const { sheetId, startRow, endRow, startColumn, endColumn } = range;
    for (let row = startRow; row <= endRow; row++) {
      for (let column = startColumn; column <= endColumn; column++) {
        const address = { sheetId, row, column };
        const before = overlay.get(address);
        const format = copyFormats ? reader.replaceFormat(address, null) : before.format;
        if (!before.input && !before.hyperlink && sameWorkbookCellFormat(before.format, format)) continue;
        inputsChanged ||= before.input !== null;
        changed = true;
        writes.push({ address, input: null, format, hyperlink: null });
      }
    }
  }

  if (checkAutomaticWrites && writes.length) {
    checkAutomaticWrites(writes);
    const affected = [...targets, ...preview.cleared ?? []];
    source.authorize(affected);
    scopes.push(...affected);
  }
  for (const write of writes) overlay.set(write);
  let recipe: WorkbookMergeRecipe | undefined;
  if (refresh) {
    recipe = { ...refresh, output: targets[0]! };
  } else if (action.kind === "mergeTables") {
    const { destination, ...options } = action.options;
    if (destination?.kind !== "range") {
      recipe = { output: targets[0]!, options: { ...options, sources: preview.sources.map(range =>
        ({ sheetId: range.sheetId, range: formatWorkbookRange(range) })) } };
    }
  }
  if (!changed && !preview.cleared?.length) return { inputsChanged, ...(recipe && { recipe }) };
  const { dataRows, skippedRows, collisions, errorValues, reconciliation } = preview;
  const { summary, forecast } = outputs[0]?.preview ?? {};
  const charts = outputs.flatMap((output, index) => {
    const chart = workbookTableOutputChart(output, targets[index]!.sheetId);
    return chart ? [chart] : [];
  });
  return { inputsChanged, charts, ...(recipe && { recipe }), effect: Object.freeze({ kind: action.kind, sources: preview.sources,
    targets: Object.freeze(targets), dataRows, skippedRows, collisions, errorValues,
    ...(preview.cleared?.length && { cleared: preview.cleared }), ...(reconciliation && { reconciliation }), ...(summary && { summary }), ...(forecast && { forecast }) }) };
}

import { captureWorkbookFormulaResults, indexWorkbookFormulaResults, retainWorkbookFormulaResults } from "../../formula/results/cache";
import type { WorkbookCachedFormulaResult, WorkbookFormulaSpill, WorkbookStoredFormulaResult } from "../../formula/results/types";
import { WorkbookError } from "../../model/error";
import { workbookColumns } from "../../model/range";
import type { WorkbookAddress, WorkbookSnapshot } from "../../model/types";
import { mapWorkbookPosition } from "../../structure/positions";
import type { WorkbookPositionEdit } from "../../structure/types";
import { moveWorkbookSpillRange } from "./spill";

const missingFormulaResult = Object.freeze({ status: "unavailable" } satisfies WorkbookCachedFormulaResult);

/**
 * @param initial - Checkpoint supplied by a host, file, or restoration.
 * @param manual - Whether the saved settings defer calculation.
 * @returns Validated cache and calculation lag for the checkpoint.
 */
export function openWorkbookFormulaState(initial: WorkbookSnapshot, manual: boolean) {
  const loaded = retainWorkbookFormulaResults(initial);
  const formulaResults = loaded ?? (manual ? retainWorkbookFormulaResults({
    ...initial, formulaResults: captureWorkbookFormulaResults(initial, () => missingFormulaResult)
  }) : undefined);
  const pending = initial.formulaPendingRevision;
  if (pending !== undefined && (!manual || !Number.isSafeInteger(pending) || pending < 0 || pending > initial.revision)) {
    throw new WorkbookError("invalid-input", "The saved workbook calculation status is inconsistent with its revision or calculation mode.");
  }
  const formulaPendingRevision = manual && formulaResults?.entries.length
    ? pending ?? (loaded ? undefined : initial.revision) : undefined;
  return { formulaResults, formulaPendingRevision };
}

/**
 * @param next - Workbook with the final worksheet positions and formula inputs.
 * @param before - Scalar and array values from the prior revision.
 * @param authored - Formula positions changed by the author, excluding ordinary reference relocation.
 * @param positions - The transaction's ordered movement, in publication direction.
 * @returns Prior results at surviving formula positions and blanks for new expressions.
 */
export function projectManualFormulaResults(next: WorkbookSnapshot, before: readonly WorkbookStoredFormulaResult[],
  authored: readonly WorkbookAddress[], positions: readonly WorkbookPositionEdit[]): readonly WorkbookStoredFormulaResult[] {
  const replacements = new Map<string, Set<number>>();
  for (const address of authored) {
    const cells = replacements.get(address.sheetId) ?? new Set<number>();
    cells.add(address.row * workbookColumns + address.column);
    replacements.set(address.sheetId, cells);
  }
  // Relocate the prior results in the same order as authored inputs, dropping removed cells.
  const moved: WorkbookStoredFormulaResult[] = [];
  const spills: WorkbookFormulaSpill[] = [];
  const oldArraySheets = new Set(before.flatMap(entry => entry.spill ? [entry.sheetId] : []));
  const liveFormulas = new Map(next.sheets.filter(sheet => oldArraySheets.has(sheet.id)).map(sheet => [sheet.id,
    new Set(sheet.cells.flatMap(cell => cell.input.kind === "formula" ? [cell.row * workbookColumns + cell.column] : []))
  ]));
  for (const { result, spill, sheetId, row, column } of before) {
    let address: WorkbookAddress | null = { sheetId, row, column };
    for (const position of positions) {
      if (!address) break;
      address = mapWorkbookPosition(address, position);
    }
    if (!address) continue;
    moved.push({ ...address, result });
    const key = address.row * workbookColumns + address.column;
    if (spill && liveFormulas.get(address.sheetId)?.has(key) && !replacements.get(address.sheetId)?.has(key)) {
      const range = moveWorkbookSpillRange(spill.range, positions);
      if (range) spills.push({ range, values: spill.values });
    }
  }
  const previous = indexWorkbookFormulaResults(moved);
  return captureWorkbookFormulaResults(next, address => replacements.get(address.sheetId)?.has(address.row * workbookColumns + address.column)
    ? missingFormulaResult : previous(address) ?? missingFormulaResult, spills);
}

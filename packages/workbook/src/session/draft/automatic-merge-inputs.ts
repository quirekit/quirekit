import { refreshWorkbookMergeOptions, workbookMergeSourceWindows } from "../../data/assembly/merge/refresh";
import type { WorkbookMergeRecipe } from "../../data/assembly/merge/types";
import type { WorkbookTableReader } from "../../data/assembly/types";
import { parseWorkbookRange } from "../../model/range";
import type { WorkbookAddress, WorkbookCellChange, WorkbookCellResult, WorkbookRange } from "../../model/types";
import { draftCellKey } from "../overlay";
import type { WorkbookDraft } from "../types";
import type { WorkbookDraftModel } from "./types";

/** @param address - Stored cell. @returns Key that can be compared across two draft checkpoints. */
export function automaticMergeCellKey(address: WorkbookAddress): string {
  return `${address.sheetId}:${draftCellKey(address)}`;
}

/** @param range - Table source or result. @param address - Stored cell. @returns Whether the cell belongs to it. */
export function automaticMergeContains(range: WorkbookRange, address: WorkbookAddress): boolean {
  return range.sheetId === address.sheetId && address.row >= range.startRow && address.row <= range.endRow
    && address.column >= range.startColumn && address.column <= range.endColumn;
}

/** @param previous - Last checked draft. @param next - Current cumulative draft.
 * @returns Changed positions since that checkpoint, including reverted cells. */
export function automaticMergeChangedCells(previous: WorkbookDraft | undefined, next: WorkbookDraft): readonly WorkbookCellChange[] {
  if (!previous?.changes.length) return next.changes;
  const earlier = new Map(previous.changes.map(change => [automaticMergeCellKey(change.address), change]));
  const changed = next.changes.filter(change => {
    const key = automaticMergeCellKey(change.address), old = earlier.get(key);
    earlier.delete(key);
    return old !== change;
  });
  return [...changed, ...earlier.values()];
}

/** @param recipe - Saved source ranges. @returns Where inputs may affect this merge, including its permitted append windows. */
function sourceWindows(recipe: WorkbookMergeRecipe): WorkbookRange[] {
  return workbookMergeSourceWindows(recipe.options.sources, recipe.options.followSourceRows === true)
    .map(({ range, limit }) => ({ ...range, endRow: limit }));
}

/** @param before - Last checked checkpoint. @param next - Current cumulative draft.
 * @returns Predicates for sources affected by actual value, appearance, visibility or position changes. */
export function automaticMergeInvalidation(before: WorkbookDraft | undefined, next: WorkbookDraft) {
  const cells = automaticMergeChangedCells(before, next);
  const changesBySheet = new Map<string, WorkbookCellChange[]>();
  for (const change of cells) {
    const { sheetId } = change.address;
    const existing = changesBySheet.get(sheetId);
    if (existing) existing.push(change);
    else changesBySheet.set(sheetId, [change]);
  }
  const positions = new Set(next.positionEdits?.slice(before?.positionEdits?.length ?? 0).map(({ sheetId }) => sheetId));
  const labels = new Set(next.worksheetDelta?.changes.slice(before?.worksheetDelta?.changes.length ?? 0)
    .filter(({ before, after }) => before?.name !== after?.name).map(({ sheetId }) => sheetId));
  const visibility = new Set<string>();
  const filterBasis = new Map(before?.filterChanges?.map(change => [change.sheetId, change.after]));
  for (const change of next.filterChanges ?? []) {
    const prior = filterBasis.has(change.sheetId) ? filterBasis.get(change.sheetId) : change.before;
    if (JSON.stringify(prior?.hiddenRows ?? []) !== JSON.stringify(change.after?.hiddenRows ?? [])) visibility.add(change.sheetId);
  }
  for (const change of before?.filterChanges ?? []) if (!next.filterChanges?.some(other => other.sheetId === change.sheetId)) visibility.add(change.sheetId);
  const dimensionBasis = new Map(before?.dimensionChanges?.map(change => [change.sheetId, change.after]));
  for (const change of next.dimensionChanges ?? []) {
    const prior = dimensionBasis.get(change.sheetId) ?? change.before;
    const masks = [prior, change.after].map(({ rows, outline }) => [rows.filter(row => row.hidden !== undefined).map(({ first, last, hidden }) => [first, last, hidden]), outline?.row]);
    if (JSON.stringify(masks[0]) !== JSON.stringify(masks[1])) visibility.add(change.sheetId);
  }
  for (const change of before?.dimensionChanges ?? []) if (!next.dimensionChanges?.some(other => other.sheetId === change.sheetId)) visibility.add(change.sheetId);
  for (const change of next.structuredTableChanges ?? []) {
    const prior = before?.structuredTableChanges?.find(other => other.id === change.id)?.after ?? change.before;
    if (JSON.stringify(prior?.filter?.hiddenRows ?? []) !== JSON.stringify(change.after?.filter?.hiddenRows ?? [])) {
      visibility.add((change.after ?? change.before)!.range.sheetId);
    }
  }
  return {
    cells,
    /** @param recipe - Current settings. @returns Whether a changed source can affect its generated output. */
    affects(recipe: WorkbookMergeRecipe): boolean {
      return sourceWindows(recipe).some(range => positions.has(range.sheetId)
        || (recipe.options.sourceColumn || recipe.options.contents === "links") && labels.has(range.sheetId)
        || !recipe.options.includeHidden && visibility.has(range.sheetId)
        || (changesBySheet.get(range.sheetId) ?? []).some(({ address, format, hyperlink, before, after }) => automaticMergeContains(range, address)
          && (before !== after || hyperlink || format && recipe.options.copyFormats !== false)));
    }
  };
}

/** @param recipe - Active merge. @param reader - Current table inputs. @param model - Sparse workbook cells.
 * @returns Authored calculated cells the ordinary assembly can read. */
export function automaticMergeFormulaInputs(recipe: WorkbookMergeRecipe, reader: WorkbookTableReader, model: WorkbookDraftModel): WorkbookAddress[] {
  const formulas: WorkbookAddress[] = [];
  for (const { sheetId, range } of refreshWorkbookMergeOptions(recipe, reader).sources) {
    const from = parseWorkbookRange(sheetId, range);
    for (const { row, column, input } of model.overlay.inputsInRange(from)) {
      if (input.kind === "formula" && (recipe.options.includeHidden || row < from.startRow + (recipe.options.headers ?? 1) || !reader.hidden(sheetId, row))) {
        formulas.push({ sheetId, row, column });
      }
    }
  }
  return formulas;
}

/** @param before - Value at the preceding calculation. @param after - Value in the projected revision.
 * @returns Whether a table merge observes the same typed value. */
export function sameAutomaticMergeResult(before: WorkbookCellResult, after: WorkbookCellResult): boolean {
  if (before.status !== after.status) return false;
  if (before.status === "value" && after.status === "value") return before.value === after.value;
  if (before.status === "error" && after.status === "error") return before.code === after.code;
  return true;
}

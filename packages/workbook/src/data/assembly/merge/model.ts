import { Check } from "typebox/value";
import { WorkbookError } from "../../../model/error";
import { formatWorkbookRange, parseWorkbookRange, validateWorkbookRange, workbookRangeSize, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookWorksheetIdentity } from "../../../structure/types";
import { workbookMergeRecipeSettingsSchema } from "../schema";
import type { WorkbookMergeAutoRefreshChange, WorkbookMergeRecipe, WorkbookMergeRecipeChange } from "./types";

/** @param recipe - Proposed persisted configuration. @param sheets - Identities available in this workbook.
 * @returns Validated settings and references detached from the caller's objects. */
export function copyWorkbookMergeRecipe(recipe: WorkbookMergeRecipe, sheets: ReadonlySet<string>): WorkbookMergeRecipe {
  if (!recipe || !recipe.output || !sheets.has(recipe.output.sheetId) || !Check(workbookMergeRecipeSettingsSchema, recipe.options)) {
    throw new WorkbookError("invalid-input", "The saved merge has an invalid destination or settings.");
  }
  validateWorkbookRange(recipe.output);
  if (workbookRangeSize(recipe.output) > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "The saved merge result exceeds the output cell limit.");
  }
  const sources = recipe.options.sources.map(({ sheetId, range }) => {
    if (!sheets.has(sheetId) || sheetId === recipe.output.sheetId) {
      throw new WorkbookError("invalid-input", "The saved merge needs source worksheets distinct from its result.");
    }
    return Object.freeze({ sheetId, range: formatWorkbookRange(parseWorkbookRange(sheetId, range)) });
  });
  const { sheetId, startRow, endRow, startColumn, endColumn } = recipe.output;
  return Object.freeze({ output: Object.freeze({ sheetId, startRow, endRow, startColumn, endColumn }), options: Object.freeze({ ...recipe.options, sources: Object.freeze(sources) }) });
}

/** @param left - Earlier recipe. @param right - Proposed recipe. @returns Whether the saved configuration is unchanged. */
export function sameWorkbookMergeRecipe(left: WorkbookMergeRecipe | null | undefined, right: WorkbookMergeRecipe | null | undefined): boolean {
  return left === right || left != null && right != null && JSON.stringify(left) === JSON.stringify(right);
}

/** @param changes - Full recipe deltas. @returns Changed settings for generated results, without the source criteria. */
export function workbookMergeAutoRefreshChanges(changes: readonly WorkbookMergeRecipeChange[] = []): readonly WorkbookMergeAutoRefreshChange[] | undefined {
  const settings = changes.flatMap(({ sheetId, before, after }) => {
    if (!after) return [];
    const enabled = before?.options.autoRefresh === true, next = after.options.autoRefresh === true;
    return enabled === next ? [] : [Object.freeze({ sheetId, before: enabled, after: next })];
  });
  return settings.length ? Object.freeze(settings) : undefined;
}

/** @param recipes - Checkpoint configurations. @param directory - Current worksheet identities.
 * @returns Validated merge configurations indexed by result worksheet. */
export function readWorkbookMergeRecipes(recipes: readonly WorkbookMergeRecipe[], directory: readonly WorkbookWorksheetIdentity[]): readonly WorkbookMergeRecipe[] {
  const sheets = new Set(directory.map(({ id }) => id)), seen = new Set<string>();
  return Object.freeze(recipes.map(value => {
    const entry = copyWorkbookMergeRecipe(value, sheets);
    if (seen.has(entry.output.sheetId)) throw new WorkbookError("invalid-input", "A result worksheet can have only one saved merge.");
    seen.add(entry.output.sheetId);
    return entry;
  }));
}

/** @param before - Installed merge configurations. @param changes - Reversible metadata deltas.
 * @param directory - Worksheets present after the operation. @returns Next validated configurations. */
export function stageWorkbookMergeRecipes(before: readonly WorkbookMergeRecipe[], changes: readonly WorkbookMergeRecipeChange[],
  directory: readonly WorkbookWorksheetIdentity[]): readonly WorkbookMergeRecipe[] {
  const entries = new Map(before.map(recipe => [recipe.output.sheetId, recipe]));
  for (const change of changes) {
    if (!sameWorkbookMergeRecipe(entries.get(change.sheetId) ?? null, change.before)
      || change.after && change.sheetId !== change.after.output.sheetId) {
      throw new WorkbookError("stale-revision", "The saved merge has changed. Review the current result before refreshing it.");
    }
    if (change.after) entries.set(change.sheetId, change.after);
    else entries.delete(change.sheetId);
  }
  return readWorkbookMergeRecipes([...entries.values()], directory);
}

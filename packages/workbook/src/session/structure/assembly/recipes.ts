import { copyWorkbookMergeRecipe, sameWorkbookMergeRecipe } from "../../../data/assembly/merge/model";
import { relocateWorkbookMergeRecipe } from "../../../data/assembly/merge/position";
import type { WorkbookMergeRecipe, WorkbookMergeRecipeChange } from "../../../data/assembly/merge/types";
import type { WorkbookPositionEdit, WorkbookWorksheetIdentity } from "../../../structure/types";

/** @param initial - Published merge configurations. @param worksheets - Current draft directory.
 * @returns Private saved merge changes, applied with their generated cells. */
export function createWorkbookMergeRecipeDraft(initial: readonly WorkbookMergeRecipe[], worksheets: () => readonly WorkbookWorksheetIdentity[]) {
  let original: Map<string, WorkbookMergeRecipe> | undefined;
  let entries: Map<string, WorkbookMergeRecipe> | undefined;

  /** @returns Isolated registry, allocated only for a merge or a structural change. */
  function write() {
    original ??= new Map(initial.map(recipe => [recipe.output.sheetId, recipe]));
    return entries ??= new Map(original);
  }
  return {
    /** @returns Current configurations, including metadata changes made in this draft. */
    list(): readonly WorkbookMergeRecipe[] { return entries ? [...entries.values()] : initial; },
    /** @param sheetId - Result worksheet. @returns Configuration after all preceding draft commands. */
    get(sheetId: string): WorkbookMergeRecipe | undefined {
      return entries ? entries.get(sheetId) : initial.find(recipe => recipe.output.sheetId === sheetId);
    },
    /** @param value - New result location and configuration. */
    set(value: WorkbookMergeRecipe): void {
      const recipe = copyWorkbookMergeRecipe(value, new Set(worksheets().map(({ id }) => id)));
      write().set(recipe.output.sheetId, recipe);
    },
    /** @param sheetId - Deleted worksheet. */
    removeWorksheet(sheetId: string): void {
      if (!initial.length && !entries) return;
      const current = write();
      for (const [id, recipe] of current) {
        if (id === sheetId || recipe.options.sources.some(source => source.sheetId === sheetId)) current.delete(id);
      }
    },
    /** @param edit - Mutation of the original worksheet coordinates. */
    relocate(edit: WorkbookPositionEdit): void {
      if (!initial.length && !entries) return;
      const current = write();
      for (const [id, recipe] of current) {
        const next = relocateWorkbookMergeRecipe(recipe, edit);
        if (next) current.set(id, next);
        else current.delete(id);
      }
    },
    /** @returns The forward patch that pairs configuration changes with the generated cells. */
    changes(): readonly WorkbookMergeRecipeChange[] {
      if (!original || !entries) return [];
      const baseline = original, current = entries;
      return Object.freeze([...new Set([...baseline.keys(), ...current.keys()])].flatMap(sheetId => {
        const before = baseline.get(sheetId) ?? null, after = current.get(sheetId) ?? null;
        return sameWorkbookMergeRecipe(before, after) ? [] : [Object.freeze({ sheetId, before, after })];
      }));
    }
  };
}

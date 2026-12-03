import type { WorkbookRange, WorkbookPresentationMetadata, WorkbookSnapshot } from "../../model/types";
import type { WorkbookAppearance } from "../types";
import { indexWorkbookMerges, workbookMergeKey } from "./model";
import type { WorkbookMergeChange } from "./types";

const empty = indexWorkbookMerges("", []);

/** @param initial - Loaded workbook. @param appearance - Retained legacy merge layout in the initial coordinates.
 * @returns Authoritative merge state with independently staged publication. */
export function createWorkbookMergeStore(initial: WorkbookSnapshot, appearance: WorkbookAppearance | undefined) {
  const sheets = new Map<string, typeof empty>();
  for (const { id, merges } of initial.sheets) {
    if (merges) {
      sheets.set(id, indexWorkbookMerges(id, merges));
      continue;
    }
    const legacy = appearance?.sheets.get(id)?.merges;
    if (legacy?.length) {
      try { sheets.set(id, indexWorkbookMerges(id, legacy)); } catch { /* Invalid legacy geometry stays in the retained source. */ }
    }
  }
  /** @param sheetId - Worksheet owner. @returns The already validated index for this revision. */
  function index(sheetId: string) { return sheets.get(sheetId) ?? empty; }

  return {
    index,
    /** @param sheetId - Worksheet owner. @param target - Optional query rectangle. @returns Matching committed merge definitions. */
    list(sheetId: string, target?: WorkbookRange): readonly WorkbookRange[] {
      const sheet = index(sheetId);
      return target ? sheet.overlapping(target) : sheet.ranges;
    },
    /** @param snapshot - Published inputs and metadata. @param layout - Retained file layout at this revision.
     * @returns Checkpoint whose merge geometry supersedes any legacy projection. */
    checkpoint<Checkpoint extends WorkbookPresentationMetadata>(snapshot: Checkpoint, layout: WorkbookAppearance | undefined): Checkpoint {
      if (!sheets.size && !layout) return snapshot;
      return { ...snapshot, sheets: snapshot.sheets.map(sheet => {
        const state = sheets.get(sheet.id);
        const inherited = sheet.origin && layout?.sheets.get(sheet.id)?.merges.length;
        return state || inherited ? { ...sheet, merges: (state ?? empty).ranges } : sheet;
      }) };
    },
    /** @param changes - Validated merge patch. @returns Staged queries and an atomic installation of its indexes. */
    stage(changes: readonly WorkbookMergeChange[]) {
      const staged = new Map(changes.map(({ sheetId, added, removed }) => {
        const gone = new Set(removed.map(workbookMergeKey));
        const remaining = (sheets.get(sheetId) ?? empty).ranges.filter(range => !gone.has(workbookMergeKey(range)));
        return [sheetId, indexWorkbookMerges(sheetId, [...remaining, ...added])] as const;
      }));
      return {
        /** @param range - Target region. @returns Whether the new merge layout intersects it. */
        intersects(range: WorkbookRange): boolean { return (staged.get(range.sheetId) ?? index(range.sheetId)).overlapping(range).length > 0; },
        /** Publishes the validated merge geometry. */
        publish(): void { for (const [sheetId, current] of staged) sheets.set(sheetId, current); }
      };
    }
  };
}

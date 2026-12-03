import { sameWorkbookSortState, type WorkbookSortState, type WorkbookStructuredTableSorts, type WorkbookWorksheetSortChange, type WorkbookWorksheetSorts } from "@quirekit/workbook";
import { presentWorkbookRange } from "../view";

const scopes = ["worksheet", "table", "filter"] as const;

/** @param sorts - Independent criteria for a worksheet or table. @returns A1 targets and native keys for the shared commands. */
export function presentWorkbookSorts(sorts?: (WorkbookWorksheetSorts & WorkbookStructuredTableSorts) | null) {
  return scopes.flatMap(scope => {
    const state = sorts?.[scope];
    if (!state) return [];
    return [{ scope, target: presentWorkbookRange(state.range), axis: state.axis ?? "row", keys: state.keys,
      caseSensitive: Boolean(state.caseSensitive), ...(state.sortMethod && { sortMethod: state.sortMethod }) }];
  });
}

/** @param before - Previous criteria. @param after - Current criteria. @returns Changed saved conditions by owner. */
export function presentWorkbookSortDelta(before?: (WorkbookWorksheetSorts & WorkbookStructuredTableSorts) | null,
  after?: (WorkbookWorksheetSorts & WorkbookStructuredTableSorts) | null) {
  return scopes.flatMap(scope => {
    const prior = before?.[scope], next = after?.[scope];
    if (sameWorkbookSortState(prior, next)) return [];
    return [{ before: presentWorkbookSorts({ [scope]: prior })[0] ?? null, after: presentWorkbookSorts({ [scope]: next })[0] ?? null }];
  });
}

/** @param changes - Exact worksheet differences. @returns Bounded changes limited to the affected owners. */
export function presentWorkbookSortChanges(changes: readonly WorkbookWorksheetSortChange[] = []) {
  const entries = changes.flatMap(({ before, after }) => presentWorkbookSortDelta(before, after));
  return { count: entries.length, entries: entries.slice(0, 20) };
}

/** @param criteria - Saved priority, collation and case rules. @returns Bounded labels for a sort review. */
export function describeWorkbookSortCriteria(criteria: Pick<WorkbookSortState, "keys" | "sortMethod" | "caseSensitive">): string {
  const keys = criteria.keys.slice(0, 6).map(key => {
    const at = "row" in key ? `row ${key.row}` : `column ${key.column}`;
    if ("direction" in key) {
      if (!key.customList) return `${at} ${key.direction === "asc" ? "ascending" : "descending"}`;
      const ordered = key.direction === "asc" ? key.customList : [...key.customList].reverse();
      const shown = ordered.slice(0, 6).map(value => JSON.stringify(value.length > 40 ? value.slice(0, 40) + "…" : value));
      if (ordered.length > shown.length) shown.push("…");
      return `${at} custom order ${shown.join(" → ")}`;
    }
    const criterion = "icon" in key ? key.icon ? `${key.icon.set} icon ${key.icon.index + 1}` : "no icon"
      : key.color === null ? "no fill" : `${key.source} ${key.color}`;
    return `${at} ${criterion} ${key.position}`;
  });
  if (criteria.keys.length > keys.length) keys.push(`${criteria.keys.length - keys.length} more keys`);
  const method = criteria.sortMethod === "stroke" ? " with Chinese stroke order"
    : criteria.sortMethod === "pinYin" ? " with Chinese pinyin order" : "";
  return keys.join(", ") + method + (criteria.caseSensitive ? " (case-sensitive)" : "");
}

/** @param changes - Bounded changed sort criteria. @param names - Worksheet names at the reviewed revision.
 * @param tableName - Name of the structured table when these criteria belong to it.
 * @returns Directions, keys and ranges for the approval text. */
export function describeWorkbookSortChanges(changes: ReturnType<typeof presentWorkbookSortChanges>, names: ReadonlyMap<string, string>, tableName?: string): string[] {
  const descriptions = changes.entries.map(({ before, after }) => {
    const entry = after ?? before!;
    const { sheetId, range } = entry.target;
    const owner = tableName ? `${JSON.stringify(tableName)} ${entry.scope === "filter" ? "table filter" : "table"}`
      : entry.scope === "filter" ? "filter" : "worksheet";
    const sheet = names.get(sheetId) ?? sheetId;
    if (!after) return `Remove the saved ${owner} sort for "${sheet}" ${range}.`;
    const axis = entry.axis === "row" ? "row" : "column";
    return `Save the ${owner} ${axis} sort for "${sheet}" ${range} by ${describeWorkbookSortCriteria(entry)}.`;
  });
  if (changes.count > descriptions.length) descriptions.push(`${changes.count} saved sort changes in total.`);
  return descriptions;
}

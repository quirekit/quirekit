import { validateWorkbookWorksheetName } from "../../structure/worksheets";

/** @param name - Proposed group label. @returns A nonempty worksheet name derived from it. */
export function workbookTableGroupName(name: string): string {
  const safe = name.replace(/[\\/:?*\[\]\p{Cc}]/gu, " ").trim().replace(/^'+|'+$/gu, "").trim();
  return boundedWorkbookName(safe || "Group", 31);
}

/** @param name - A normalized name. @param max - Number of UTF-16 code units available. @returns Truncated name with an intact final character. */
function boundedWorkbookName(name: string, max: number): string {
  return name.slice(0, max).replace(/\p{Surrogate}$|'+$/gu, "").trimEnd() || "Sheet";
}

/** @param existing - Occupied names in the destination directory. @returns Stable allocation for each new table. */
export function createWorkbookTableNames(existing: readonly string[]) {
  const names = new Set(existing.map(name => name.toUpperCase()));
  /** @param stem - Requested valid name, before any suffix. @returns Unique name in this plan. */
  return (stem: string): string => {
    validateWorkbookWorksheetName(stem);
    let name = stem;
    for (let index = 2; names.has(name.toUpperCase()); index++) {
      const suffix = ` (${index})`;
      name = boundedWorkbookName(stem, 31 - suffix.length) + suffix;
    }
    names.add(name.toUpperCase());
    return name;
  };
}

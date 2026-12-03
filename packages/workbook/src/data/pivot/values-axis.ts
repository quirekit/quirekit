import { workbookPivotKey } from "./cache";
import type { WorkbookPivotAxisEntry, WorkbookPivotGroup, WorkbookPivotLayout, WorkbookPivotValuesAxis } from "./types";

/** @param layout - Source or projected layout. @returns The configured or default placement. */
export function workbookPivotValuesAxis(layout: Pick<WorkbookPivotLayout, "valuesAxis" | "columnFields">): WorkbookPivotValuesAxis {
  return layout.valuesAxis ?? { axis: "column", position: layout.columnFields.length };
}

/** @param groups - Ordered details, prefixes and totals of one dimension axis.
 * @param position - Number of dimensions preceding the synthetic field, when visible here.
 * @param measures - Number of value measures. @returns The order used by both the worksheet and XLSX. */
export function projectWorkbookPivotValues(groups: readonly WorkbookPivotGroup[], position: number | undefined,
  measures: number): WorkbookPivotAxisEntry[] {
  const entries: WorkbookPivotAxisEntry[] = [];
  /** @param group - One axis group. @param measure - Measure when inside its subtree. */
  function append(group: WorkbookPivotGroup, measure?: number): void {
    if (group.blank && entries.at(-1)?.group.blank) return;
    entries.push({ group, ...(measure !== undefined && { measure }) });
  }
  if (position === undefined) {
    for (const group of groups) append(group);
    return entries;
  }
  for (let start = 0; start < groups.length;) {
    const first = groups[start]!;
    if ((first.heading || first.blank) && first.items.length <= position) {
      append(first);
      start++;
      continue;
    }
    let end = start + 1;
    // Within a preceding dimension prefix, emit each measure's complete subtree.
    // A parent row outside the measure subtree delimits its descendants.
    if (first.items.length > position) {
      const prefix = first.items.slice(0, position).map(workbookPivotKey);
      while (end < groups.length) {
        const candidate = groups[end]!;
        if (candidate.items.length <= position || !prefix.every((key, index) => key === workbookPivotKey(candidate.items[index]!))) break;
        end++;
      }
    }
    for (let measure = 0; measure < measures; measure++) {
      for (let index = start; index < end; index++) append(groups[index]!, measure);
    }
    start = end;
  }
  return entries;
}

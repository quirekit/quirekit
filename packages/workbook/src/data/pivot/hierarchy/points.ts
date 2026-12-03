import type { WorkbookAddress } from "../../../model/types";
import { workbookPivotKey } from "../cache";
import type { WorkbookPivotGroup } from "../types";
import type { WorkbookPivotAxisFieldRef, WorkbookPivotExpansionPoint } from "./types";

/** @param group - A visible axis tuple. @param prior - Previous tuple. @param level - Last field in the prefix.
 * @returns Whether both visible items have the same prefix at this depth. */
export function repeatsWorkbookPivotPrefix(group: WorkbookPivotGroup, prior: WorkbookPivotGroup | undefined, level: number): boolean {
  return !!prior && !prior.total && prior.items.length > level
    && group.items.slice(0, level + 1).every((value, index) => workbookPivotKey(value) === workbookPivotKey(prior.items[index]!));
}

/** @param anchor - Report origin. @param fields - Field references in the expanded axis space.
 * @returns A collector that records expansion actions alongside the emitted labels. */
export function createWorkbookPivotExpansionPoints(anchor: WorkbookAddress, fields: ReadonlyMap<number, WorkbookPivotAxisFieldRef>) {
  const points: WorkbookPivotExpansionPoint[] = [];
  return {
    points,
    /** @param axis - Row or column hierarchy. @param axisFields - Native field order for that axis.
     * @param group - Current axis group. @param prior - Immediately preceding comparable group.
     * @param level - Dimension of this label. @param row - Row offset from the report. @param column - Column offset.
     * @param leading - Whether a subtotal doubles as the opening group label. */
    add(axis: "row" | "column", axisFields: readonly number[], group: WorkbookPivotGroup, prior: WorkbookPivotGroup | undefined,
      level: number, row: number, column: number, leading = false): void {
      const own = level === group.items.length - 1;
      if (level >= axisFields.length - 1 || own && group.subtotal && !leading) return;
      const ref = fields.get(axisFields[level]!)!;
      points.push(Object.freeze({ ...ref, axis, sheetId: anchor.sheetId, row: anchor.row + row, column: anchor.column + column,
        item: group.items[level]!, expanded: !(own && group.collapsed), first: !repeatsWorkbookPivotPrefix(group, prior, level) }));
    }
  };
}

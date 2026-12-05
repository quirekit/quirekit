import { v4 as uuidv4 } from "uuid";
import { sameWorkbookPivot } from "../../../data/pivot/store";
import type { WorkbookPivotTable } from "../../../data/pivot/types";
import { WorkbookError } from "../../../model/error";
import { workbookRangesOverlap } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import { mapWorkbookRange } from "../../../structure/map";
import type { WorkbookAxisMove, WorkbookAxisSplice } from "../../../structure/types";
import type { createWorkbookPivotSlicerDraft } from "./slicer/draft";

/** @param range - A PivotTable rectangle. @param splice - Validated axis edit.
 * @returns Whether cells inside the range are being removed or separated. */
function splits(range: WorkbookRange, splice: WorkbookAxisSplice): boolean {
  if (range.sheetId !== splice.sheetId) return false;
  const from = splice.axis === "row" ? range.startRow : range.startColumn;
  const to = splice.axis === "row" ? range.endRow : range.endColumn;
  return splice.index <= to && (splice.kind === "insert" ? splice.index > from : splice.index + splice.count > from);
}

/** @param entry - Previous pivot. @param splice - Axis operation before canonical coordinates move.
 * @returns A pivot with its cache fixed and both live rectangles moved. */
function relocateWorkbookPivot(entry: WorkbookPivotTable, splice: WorkbookAxisSplice): WorkbookPivotTable {
  if (splits(entry.output, splice)
    || splice.axis === "column" && splits(entry.source, splice)
    || splice.axis === "row" && splice.kind === "delete" && entry.source.sheetId === splice.sheetId
      && splice.index <= entry.source.startRow && splice.index + splice.count > entry.source.startRow) {
    throw new WorkbookError("command-unavailable", "请先移动数据透视表或调整数据源，再插入或删除这些行列。");
  }
  const source = mapWorkbookRange(entry.source, splice);
  const output = mapWorkbookRange(entry.output, splice);
  if (!source || source.startRow === source.endRow || !output ||
    output.endRow - output.startRow !== entry.output.endRow - entry.output.startRow ||
    output.endColumn - output.startColumn !== entry.output.endColumn - entry.output.startColumn) {
    throw new WorkbookError("command-unavailable", "行列调整后数据透视表或数据源将超出工作表。");
  }
  return { ...entry, source, output };
}

/** @param entry - Pivot on the source worksheet. @param sheetId - Copied worksheet. @param name - Unique workbook name.
 * @returns Independent pivot with a copied ID and updated local source. */
function duplicateWorkbookPivot(entry: WorkbookPivotTable, sheetId: string, name: string): WorkbookPivotTable {
  const { slicers: _slicers, ...report } = entry;
  return { ...report, id: uuidv4(), name, output: { ...entry.output, sheetId },
    source: entry.source.sheetId === entry.output.sheetId ? { ...entry.source, sheetId } : entry.source };
}

/** @param current - Canonical PivotTables including earlier draft edits.
 * @param slicers - Position and relationship edits for linked controls.
 * @param authorize - Verifies and records the affected positions. @param stage - Stages the next PivotTable state.
 * @returns PivotTable operations driven by worksheet structure. */
export function createWorkbookPivotPositionDraft(current: ReadonlyMap<string, WorkbookPivotTable>,
  slicers: Pick<ReturnType<typeof createWorkbookPivotSlicerDraft>, "relocate" | "assertShiftAllowed" | "duplicate" | "detach">,
  authorize: (ranges: WorkbookRange[]) => void, stage: (id: string, next: WorkbookPivotTable | null) => void) {
  /** @param ranges - Structural edit coverage. @param action - The user-facing operation. */
  function assertTablesUntouched(ranges: readonly WorkbookRange[], action: string): void {
    for (const table of current.values()) {
      if (ranges.some(range => workbookRangesOverlap(table.source, range) || workbookRangesOverlap(table.output, range))) {
        throw new WorkbookError("command-unavailable", `${action}涉及数据透视表的源数据或结果，请调整选区。`);
      }
    }
  }

  return {
    /** @param splice - Structural change before positions move. */
    relocate(splice: WorkbookAxisSplice): void {
      for (const table of current.values()) {
        if (table.output.sheetId !== splice.sheetId && table.source.sheetId !== splice.sheetId) continue;
        const next = relocateWorkbookPivot(table, splice);
        if (sameWorkbookPivot(table, next)) continue;
        authorize([table.source, table.output]);
        stage(table.id, next);
      }
      slicers.relocate(splice);
    },
    /** @param move - Whole-axis movement. @param ranges - Both source and destination bands. */
    move(move: WorkbookAxisMove, ranges: readonly WorkbookRange[]): void {
      assertTablesUntouched(ranges, "移动行列");
      slicers.relocate(move);
    },
    /** @param scope - Area that may affect the pivot source or output. @param action - Movement being checked. */
    assertShiftAllowed(scope: WorkbookRange, action = "局部插删"): void {
      slicers.assertShiftAllowed(scope, action);
      assertTablesUntouched([scope], action);
    },
    /** @param sourceId - Copied worksheet. @param sheetId - New worksheet identity. */
    duplicate(sourceId: string, sheetId: string): void {
      const copies = new Map<string, string>();
      for (const table of [...current.values()]) {
        if (table.output.sheetId !== sourceId) continue;
        authorize([table.source, table.output]);
        const base = table.name.slice(0, 240);
        let name = base + " 副本", suffix = 2;
        while ([...current.values()].some(entry => entry.name.toUpperCase() === name.toUpperCase())) name = base + " 副本 " + suffix++;
        const copy = duplicateWorkbookPivot(table, sheetId, name);
        stage(copy.id, copy);
        copies.set(table.id, copy.id);
      }
      slicers.duplicate(sourceId, sheetId, copies);
    },
    /** @param sheetId - Worksheet being removed. */
    removeWorksheet(sheetId: string): void {
      const removed = new Set([...current.values()].filter(table => table.output.sheetId === sheetId).map(table => table.id));
      slicers.detach(removed, sheetId);
      for (const table of current.values()) {
        if (table.output.sheetId === sheetId) {
          authorize([table.source, table.output]);
          stage(table.id, null);
        } else if (table.source.sheetId === sheetId) {
          throw new WorkbookError("command-unavailable", "请先移除或更换引用此工作表的数据透视表来源。");
        }
      }
    }
  };
}

import { BooleanNumber, type ICommandInfo, type IRowAutoHeightInfo } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import {
  AddWorksheetMergeMutation, RemoveWorksheetMergeMutation, SetColHiddenMutation, SetColVisibleMutation, SetRangeValuesMutation,
  SetRowVisibleMutation, SetWorksheetColWidthMutation,
  SetWorksheetRowAutoHeightMutation, SetWorksheetRowIsAutoHeightMutation,
  type ISetColVisibleMutationParams, type ISetRangeValuesMutationParams, type ISetRowVisibleMutationParams,
  type ISetWorksheetColWidthMutationParams, type ISetWorksheetRowIsAutoHeightMutationParams
} from "@univerjs/sheets";
import type { UniverGridWorkbook, WorkbookGridOptions } from "../../types";
import { readGridScrollAnchor, scrollGridToAnchor } from "../viewport/scroll";
import { measureGridAutoRowHeight } from "./measure";
import type { GridAutoHeightWork } from "./types";

const heightFrameMs = 5;
const heightCommands = new Set([SetRangeValuesMutation.id, SetWorksheetColWidthMutation.id, SetWorksheetRowIsAutoHeightMutation.id,
  SetRowVisibleMutation.id, SetColVisibleMutation.id, SetColHiddenMutation.id, AddWorksheetMergeMutation.id, RemoveWorksheetMergeMutation.id]);

/** @param api - Existing canvas command service. @param workbook - Installed grid projection.
 * @param options - Grid host and error reporter. @param ready - Whether the grid can accept layout updates.
 * @param replay - Runs a renderer-only mutation under the projection's write guard.
 * @returns A frame-bounded layout observer for automatic row heights. */
export function bindGridAutoRowHeights(api: FUniver, workbook: UniverGridWorkbook, options: WorkbookGridOptions,
  ready: () => boolean, replay: (run: () => boolean) => boolean) {
  const owner = options.parent.ownerDocument.defaultView;
  if (!owner) return;
  const unitId = workbook.getId();
  const visited = new Map<string, GridAutoHeightWork>();
  let frame: number | undefined;

  /** Measures affected rows against current widths, before publishing any geometry. */
  function flush(): void {
    frame = undefined;
    if (!ready()) return;
    const sheet = workbook.getActiveSheet();
    const skeleton = sheet.getSkeleton();
    if (!skeleton) return;
    const subUnitId = sheet.getSheetId();
    let work = visited.get(subUnitId);
    if (!work) {
      work = { dirty: new Set(), columns: new Set(),
        scan: { rows: Object.keys(skeleton.worksheet.getCellMatrix().getMatrix())[Symbol.iterator]() } };
      visited.set(subUnitId, work);
    }
    if (work.columns.size) {
      // Rows already reached were measured against older widths. Revisit affected columns
      // while keeping the unfinished initial traversal wide enough to cover all content.
      const columns = work.scan && !work.scan.columns ? undefined : new Set([...work.scan?.columns ?? [], ...work.columns]);
      work.scan = { rows: Object.keys(skeleton.worksheet.getCellMatrix().getMatrix())[Symbol.iterator](), columns };
      work.columns.clear();
    }
    const heights: IRowAutoHeightInfo[] = [];
    const measured = new Set<number>();
    const urgent = work.dirty.values();
    const deadline = owner!.performance.now() + heightFrameMs;
    do {
      const next = urgent.next();
      const row = next.done ? Number(work.scan?.rows.next().value) : next.value;
      if (!Number.isFinite(row)) { work.scan = undefined; break; }
      work.dirty.delete(row);
      if (measured.has(row)) continue;
      measured.add(row);
      const height = measureGridAutoRowHeight(skeleton, row, next.done ? work.scan?.columns : undefined);
      if (height !== undefined && height !== sheet.getRowHeight(row)) heights.push({ row, autoHeight: height });
    } while (owner!.performance.now() < deadline);
    if (heights.length) {
      const viewport = readGridScrollAnchor(sheet);
      const installed = replay(() => api.syncExecuteCommand(SetWorksheetRowAutoHeightMutation.id,
        { unitId, subUnitId, rowsAutoHeightInfo: heights }));
      if (!installed) throw new Error("工作表自动行高更新失败。");
      if (viewport) scrollGridToAnchor(api, unitId, sheet, viewport);
    }
    if (work.dirty.size || work.scan) schedule();
  }

  /** Coalesces sheet activation and committed layout dependencies into one native frame. */
  function schedule(): void {
    if (frame !== undefined || !ready()) return;
    const work = visited.get(workbook.getActiveSheet().getSheetId());
    if (work && !work.dirty.size && !work.columns.size && !work.scan) return;
    frame = owner!.requestAnimationFrame(() => {
      try { flush(); } catch (error) { options.onError(error); }
    });
  }

  /** @param command - Completed native projection of a committed workbook edit. */
  function invalidate({ id, params }: ICommandInfo): void {
    if (!heightCommands.has(id)) return;
    const target = params as { unitId: string; subUnitId: string } | undefined;
    if (target?.unitId !== unitId) return;
    const work = visited.get(target.subUnitId);
    // The first visit seeds from the latest native matrix, including earlier edits.
    if (!work) { schedule(); return; }
    if (id === SetRangeValuesMutation.id) {
      for (const row of Object.keys((params as ISetRangeValuesMutationParams).cellValue ?? {})) work.dirty.add(Number(row));
    } else if (id === SetRowVisibleMutation.id) {
      // Hidden rows skipped their previous measurement. Queue only populated rows inside the opened spans.
      const matrix = workbook.getSheetBySheetId(target.subUnitId)?.getSheet().getCellMatrix();
      for (const { startRow, endRow } of (params as ISetRowVisibleMutationParams).ranges) {
        for (let row = startRow; row <= endRow; row++) if (matrix?.getRow(row)) work.dirty.add(row);
      }
    } else if (id === SetColVisibleMutation.id || id === SetColHiddenMutation.id) {
      for (const { startColumn, endColumn } of (params as ISetColVisibleMutationParams).ranges) {
        for (let column = startColumn; column <= endColumn; column++) work.columns.add(column);
      }
    } else if (id === SetWorksheetColWidthMutation.id) {
      const { colWidth } = params as ISetWorksheetColWidthMutationParams;
      if (typeof colWidth === "object") for (const column of Object.keys(colWidth)) work.columns.add(Number(column));
    } else if (id === SetWorksheetRowIsAutoHeightMutation.id) {
      const { autoHeightInfo } = params as ISetWorksheetRowIsAutoHeightMutationParams;
      if (typeof autoHeightInfo === "object") for (const [row, value] of Object.entries(autoHeightInfo)) {
        if (value === BooleanNumber.TRUE) work.dirty.add(Number(row));
      }
    } else {
      for (const { startRow } of (params as { ranges: readonly { startRow: number }[] }).ranges) work.dirty.add(startRow);
    }
    schedule();
  }

  return {
    schedule, invalidate,
    /** @param sheetId - Worksheet whose filter changed. @param previous - Old filter mask.
     * @param next - Current mask, absent after clearing all filters. */
    revealFiltered(sheetId: string, previous: ReadonlySet<number>, next?: ReadonlySet<number>): void {
      const work = visited.get(sheetId);
      if (!work) return;
      for (const row of previous) if (!next?.has(row)) work.dirty.add(row);
      schedule();
    },
    /** Releases pending measurements for the unmounted projection. */
    dispose(): void {
      if (frame !== undefined) owner.cancelAnimationFrame(frame);
      visited.clear();
    }
  };
}

import { v4 as uuidv4 } from "uuid";
import { WorkbookError } from "../../../model/error";
import { workbookRangeContains, workbookRangesOverlap } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import {
  copyWorkbookChart, maximumWorkbookCharts, sameWorkbookChart, workbookChartAnchorRange, workbookChartDataRanges
} from "../../../presentation/chart/model";
import { duplicateWorkbookChart, relocateWorkbookChart, transferWorkbookChartBindings } from "../../../presentation/chart/relocate";
import type { WorkbookChart, WorkbookChartAction, WorkbookChartChange } from "../../../presentation/chart/types";
import type { WorkbookAxisMove, WorkbookAxisSplice } from "../../../structure/types";
import type { WorkbookDraftSource } from "../../types";

/** @param source - Current published charts and authorization. @param checkSheet - Assert a sheet exists in the draft.
 * @param scopes - Extra ranges affected by this edit. @param nextOrder - Placement among other drawings.
 * @returns Detached reversible chart draft. */
export function createWorkbookChartDraft(source: WorkbookDraftSource, checkSheet: (sheetId: string) => string, scopes: WorkbookRange[],
  nextOrder: () => number | undefined) {
  const original = source.charts();
  let draft: WorkbookChart[] | undefined;
  const written = new Set<string>();

  /** @param before - Prior chart. @param after - Final chart, null for removal.
   * @param orderOnly - Whether the edit is confined to the chart's drawing frame. */
  function stage(before: WorkbookChart | null, after: WorkbookChart | null, orderOnly = false): void {
    if (sameWorkbookChart(before, after)) return;
    const targets = [before, after].flatMap(chart => chart
      ? [workbookChartAnchorRange(chart.anchor), ...(orderOnly ? [] : workbookChartDataRanges(chart))] : []);
    if (after) {
      checkSheet(after.anchor.sheetId);
      for (const range of workbookChartDataRanges(after)) checkSheet(range.sheetId);
    }
    source.authorize(targets);
    scopes.push(...targets);
    const next = draft ??= [...original];
    const id = (before ?? after)!.id;
    const position = next.findIndex(chart => chart.id === id);
    if (after && !before) {
      if (next.length >= maximumWorkbookCharts) throw new WorkbookError("resource-limit", "This workbook is at the editable chart limit.");
      next.push(after);
    } else next.splice(position, 1, ...(after ? [after] : []));
    written.add(id);
  }

  return {
    /** @returns The current chart list in the order used for older charts without layer numbers. */
    values(): readonly WorkbookChart[] { return draft ?? original; },
    /** @param id - Editable chart identity. @returns Current chart, across all worksheets. */
    get(id: string): WorkbookChart | undefined { return (draft ?? original).find(chart => chart.id === id); },
    /** @param before - Existing chart. @param after - Its validated transfer with a new placement. */
    replace(before: WorkbookChart, after: WorkbookChart): void { stage(before, copyWorkbookChart(after)); },
    /** @param chart - Existing chart. @param order - New layer within its worksheet. */
    reorder(chart: WorkbookChart, order: number): void { stage(chart, copyWorkbookChart({ ...chart, order }), true); },
    /** @param sheetId - Worksheet targeted by the command. @param action - Native chart operation in this draft. */
    edit(sheetId: string, action: WorkbookChartAction): void {
      if (action.kind === "create") {
        const chart = copyWorkbookChart({ ...action.value, order: nextOrder() });
        if (chart.anchor.sheetId !== sheetId) throw new WorkbookError("invalid-input", "The command must target the chart's owning worksheet.");
        if (source.hasDrawingId(chart.id) || written.has(chart.id)) {
          throw new WorkbookError("operation-conflict", "This drawing ID has already been used.");
        }
        stage(null, chart);
        return;
      }
      const before = (draft ?? original).find(chart => chart.anchor.sheetId === sheetId && chart.id === action.id.toLowerCase());
      if (!before) throw new WorkbookError("invalid-input", "The target worksheet does not contain that editable chart.");
      if (action.kind === "update" && action.patch.anchor && action.patch.anchor.sheetId !== sheetId) {
        throw new WorkbookError("invalid-input", "A chart's anchor must remain on its owning worksheet.");
      }
      stage(before, action.kind === "delete" ? null : copyWorkbookChart({ ...before, ...action.patch }));
    },
    /** @param from - Source cells. @param to - Destination cells. */
    transferBindings(from: WorkbookRange, to: WorkbookRange): void {
      for (const chart of draft ?? original) {
        if (workbookChartDataRanges(chart).some(range => workbookRangeContains(from, range))) {
          stage(chart, transferWorkbookChartBindings(chart, from, to));
        }
      }
    },
    /** @param edit - Axis operation about to move data and drawing markers.
     * @param replace - Whether overwriting destination cells was confirmed. */
    relocate(edit: WorkbookAxisSplice | WorkbookAxisMove, replace = false): void {
      for (const chart of [...(draft ?? original)]) {
        if (chart.anchor.sheetId !== edit.sheetId && !workbookChartDataRanges(chart).some(range => range.sheetId === edit.sheetId)) continue;
        stage(chart, relocateWorkbookChart(chart, edit, replace));
      }
    },
    /** @param scope - Touched area. @param action - Movement being checked for a chart placement or data region. */
    assertShiftAllowed(scope: WorkbookRange, action = "局部插删"): void {
      for (const chart of draft ?? original) {
        if (workbookRangesOverlap(workbookChartAnchorRange(chart.anchor), scope)
          || workbookChartDataRanges(chart).some(range => workbookRangesOverlap(range, scope))) {
          throw new WorkbookError("command-unavailable", `${action}涉及图表位置或图表数据，请调整选区。`);
        }
      }
    },
    /** @param sourceId - Sheet duplicated by the directory action. @param sheetId - New owner. */
    duplicate(sourceId: string, sheetId: string): void {
      for (const chart of [...(draft ?? original)]) {
        if (chart.anchor.sheetId === sourceId) stage(null, duplicateWorkbookChart(chart, sheetId, uuidv4()));
      }
    },
    /** @param sheetId - Deleted worksheet. */
    deleteWorksheet(sheetId: string): void {
      for (const chart of [...(draft ?? original)]) {
        if (chart.anchor.sheetId === sheetId) stage(chart, null);
        else if (workbookChartDataRanges(chart).some(range => range.sheetId === sheetId)) {
          throw new WorkbookError("command-unavailable", "Update or remove the chart that uses data from this worksheet first.");
        }
      }
    },
    /** @returns Exact net changes with enough order to undo removal. */
    changes(): readonly WorkbookChartChange[] {
      if (!draft) return [];
      const after = draft;
      return Object.freeze([...written].flatMap(id => {
        const beforeIndex = original.findIndex(chart => chart.id === id);
        const afterIndex = after.findIndex(chart => chart.id === id);
        const previous = original[beforeIndex] ?? null;
        const next = after[afterIndex] ?? null;
        return sameWorkbookChart(previous, next) ? [] : [Object.freeze({ id, before: previous, after: next,
          beforeIndex: beforeIndex < 0 ? null : beforeIndex, afterIndex: afterIndex < 0 ? null : afterIndex })];
      }));
    }
  };
}

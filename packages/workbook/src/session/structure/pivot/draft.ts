import { readWorkbookPivotCache } from "../../../data/pivot/cache";
import { changeWorkbookPivotFieldSettings } from "../../../data/pivot/field-settings/edit";
import { rememberWorkbookPivotExpansionPoints } from "../../../data/pivot/hierarchy/catalog";
import { changeWorkbookPivotExpansion } from "../../../data/pivot/hierarchy/edit";
import { copyWorkbookPivot, maximumWorkbookPivotTables } from "../../../data/pivot/model";
import { compileWorkbookPivot } from "../../../data/pivot/plan";
import { sameWorkbookPivot } from "../../../data/pivot/store";
import type { WorkbookPivotAction, WorkbookPivotChange, WorkbookPivotTable } from "../../../data/pivot/types";
import { WorkbookError } from "../../../model/error";
import { indexWorkbookRanges } from "../../../model/range-index";
import { formatWorkbookRange, workbookRangeSize, workbookRangesOverlap } from "../../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../../model/types";
import { resolveWorkbookCellFormat } from "../../../presentation/format";
import { sourceWorkbookCellAppearance } from "../../../presentation/table/styles/source";
import type { WorkbookSheetAppearance } from "../../../presentation/types";
import type { WorkbookAxisSplice } from "../../../structure/types";
import type { createWorkbookOverlay } from "../../overlay";
import type { WorkbookDraftSource } from "../../types";
import { draftDataResult } from "../../calculation/draft-result";
import { duplicateWorkbookPivot, relocateWorkbookPivot } from "./position";
import { resolveWorkbookPivotSettings } from "./settings";
import { writeWorkbookPivotOutput } from "./output";

/** @param overlay - Sparse authored cells in command order. @param source - Published inputs and permission checks.
 * @param scopes - Additional affected ranges. @param merged - Current merge intersection query.
 * @param layout - Imported styles relocated by earlier commands in the draft.
 * @returns Pivot metadata and result writes that publish with the same revision. */
export function createWorkbookPivotDraft(overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource,
  scopes: WorkbookRange[], merged: (range: WorkbookRange) => boolean, layout: ReadonlyMap<string, WorkbookSheetAppearance>) {
  const before = new Map(source.pivotTables().map(pivot => [pivot.id, pivot]));
  const current = new Map(before);
  const touched = new Set<string>();
  const index = new Map<string, ReturnType<typeof indexWorkbookRanges<WorkbookPivotTable>>>();

  /** @param range - Pivot source. @param resultsStale - Whether formulas need a fresh calculation.
   * @returns The source values and dates in the current draft coordinate space. */
  function readCache(range: WorkbookRange, resultsStale: boolean) {
    const original = source.appearance(), moved = layout.get(range.sheetId);
    const appearance = original && moved ? { ...original, sheets: new Map([[range.sheetId, moved]]) } : original;
    return readWorkbookPivotCache(range, address => draftDataResult(overlay, source, address, resultsStale), {
      dateSystem: source.dateSystem,
      numberFormat: address => resolveWorkbookCellFormat(sourceWorkbookCellAppearance(appearance, address), overlay.get(address).format)?.numberFormat
    });
  }

  /** @param id - Stable table ID. @param next - Proposed table or null when removed. */
  function stage(id: string, next: WorkbookPivotTable | null): void {
    const prior = current.get(id);
    if (prior === next) return;
    if (next) {
      if (!prior && current.size >= maximumWorkbookPivotTables) throw new WorkbookError("resource-limit", "工作簿的数据透视表数量已达上限。");
      for (const other of current.values()) {
        if (other.id === id) continue;
        if (other.name.toUpperCase() === next.name.toUpperCase()) throw new WorkbookError("invalid-input", "数据透视表名称已存在。");
      }
      current.set(id, next);
    } else current.delete(id);
    touched.add(id);
    index.clear();
  }

  return {
    /** @param id - Stable identity. @returns Current pivot including edits earlier in this draft. */
    table: (id: string) => current.get(id.toLowerCase()),
    /** @param address - Direct value or hyperlink write. */
    assertCellWritable({ sheetId, row, column }: WorkbookAddress): void {
      if (!current.size) return;
      let scan = index.get(sheetId);
      if (!scan) {
        const entries = [...current.values()].filter(pivot => pivot.output.sheetId === sheetId);
        scan = indexWorkbookRanges(entries, pivot => pivot.output);
        index.set(sheetId, scan);
      }
      if (scan({ sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column }, () => true)) {
        throw new WorkbookError("permission-denied", "请从数据透视表的设置修改此结果。");
      }
    },
    /** @param range - Worksheet rectangle chosen for merge or another layout operation. */
    assertRangeWritable(range: WorkbookRange): void {
      if ([...current.values()].some(table => workbookRangesOverlap(table.output, range))) {
        throw new WorkbookError("permission-denied", "当前区域包含数据透视表结果。");
      }
    },
    /** @param target - New output location or owning sheet. @param action - User's requested PivotTable operation.
     * @param resultsStale - Whether preceding commands may have invalidated published formula results.
     * @returns Whether result inputs or cache settings changed. */
    edit(target: WorkbookRange, action: WorkbookPivotAction, resultsStale: boolean): boolean {
      const id = (action.kind === "put" ? action.options.id : action.id).toLowerCase();
      const previous = current.get(id);
      if (action.kind !== "put" && (!previous || previous.output.sheetId !== target.sheetId)) {
        throw new WorkbookError("invalid-input", "当前工作表中找不到此数据透视表。");
      }
      if (action.kind === "remove") {
        const affected = [previous!.source, previous!.output];
        source.authorize(affected);
        scopes.push(...affected);
        writeWorkbookPivotOutput(overlay, previous!);
        stage(id, null);
        return true;
      }
      const options = action.kind === "put" ? action.options : previous!;
      const origin = action.kind === "put" ? target : previous!.output;
      if (action.kind === "put" && workbookRangeSize(target) !== 1) {
        throw new WorkbookError("invalid-input", "请选择数据透视表输出区域的起始单元格。");
      }
      overlay.sheetName(options.source.sheetId);
      source.authorize([options.source]);
      if (previous) source.authorize([previous.source, previous.output]);
      const sameSource = previous && previous.source.sheetId === options.source.sheetId
        && formatWorkbookRange(previous.source) === formatWorkbookRange(options.source);
      const cache = sameSource && action.kind !== "refresh" ? previous.cache : readCache(options.source, resultsStale);
      let selected = options;
      if (action.kind === "expand") selected = { ...options, collapsedItems: changeWorkbookPivotExpansion(previous!, action.expansion) };
      if (action.kind === "fieldSettings") selected = { ...options, fieldSettings: changeWorkbookPivotFieldSettings(previous!, action.change) };
      const settings = resolveWorkbookPivotSettings(selected, previous, Boolean(sameSource), cache, action.kind === "refresh");
      const { plan, collapsedItems } = compileWorkbookPivot(cache, settings, { sheetId: origin.sheetId, row: origin.startRow, column: origin.startColumn });
      const next = copyWorkbookPivot({ ...settings, collapsedItems, id, output: plan.output, cache });
      if (sameWorkbookPivot(previous ?? null, next)) return false;
      if ([...current.values()].some(other => other.id !== id && workbookRangesOverlap(next.output, other.output))) {
        throw new WorkbookError("invalid-input", "输出区域与另一个数据透视表相交。");
      }
      if (merged(options.source) || merged(plan.output)) throw new WorkbookError("invalid-input", "数据透视表的来源和输出区域需要完整的独立单元格。");
      const affected = [...(previous ? [previous.source, previous.output] : []), next.source, next.output];
      source.authorize(affected);
      rememberWorkbookPivotExpansionPoints(next, plan.expansionPoints);
      stage(id, next);
      writeWorkbookPivotOutput(overlay, previous, plan);
      scopes.push(...affected);
      return true;
    },
    /** @param splice - Structural change before positions move. */
    relocate(splice: WorkbookAxisSplice): void {
      for (const table of current.values()) {
        if (table.output.sheetId !== splice.sheetId && table.source.sheetId !== splice.sheetId) continue;
        const next = relocateWorkbookPivot(table, splice);
        if (sameWorkbookPivot(table, next)) continue;
        source.authorize([table.source, table.output]);
        scopes.push(table.source, table.output);
        stage(table.id, next);
      }
    },
    /** @param scope - Area that may affect the pivot source or output. @param action - Movement being checked. */
    assertShiftAllowed(scope: WorkbookRange, action = "局部插删"): void {
      for (const table of current.values()) {
        if (workbookRangesOverlap(table.source, scope) || workbookRangesOverlap(table.output, scope)) {
          throw new WorkbookError("command-unavailable", `${action}涉及数据透视表的源数据或结果，请调整选区。`);
        }
      }
    },
    /** @param sourceId - Copied worksheet. @param sheetId - New worksheet identity. */
    duplicate(sourceId: string, sheetId: string): void {
      for (const table of [...current.values()]) {
        if (table.output.sheetId !== sourceId) continue;
        source.authorize([table.source, table.output]);
        scopes.push(table.source, table.output);
        const base = table.name.slice(0, 240);
        let name = base + " 副本", suffix = 2;
        while ([...current.values()].some(entry => entry.name.toUpperCase() === name.toUpperCase())) name = base + " 副本 " + suffix++;
        const copy = duplicateWorkbookPivot(table, sheetId, name);
        stage(copy.id, copy);
      }
    },
    /** @param sheetId - Worksheet being removed. */
    removeWorksheet(sheetId: string): void {
      for (const table of current.values()) {
        if (table.output.sheetId === sheetId) {
          source.authorize([table.source, table.output]);
          scopes.push(table.source, table.output);
          stage(table.id, null);
        } else if (table.source.sheetId === sheetId) {
          throw new WorkbookError("command-unavailable", "请先移除或更换引用此工作表的数据透视表来源。");
        }
      }
    },
    /** @returns Exact observed changes, including positional edits, for the workbook journal. */
    changes(): readonly WorkbookPivotChange[] {
      return [...touched].flatMap(id => {
        const prior = before.get(id) ?? null, next = current.get(id) ?? null;
        return sameWorkbookPivot(prior, next) ? [] : [Object.freeze({ id, before: prior, after: next })];
      });
    }
  };
}

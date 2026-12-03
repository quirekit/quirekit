import { resolveWorkbookFilter } from "../../../data/filter/apply";
import { planWorkbookAdvancedFilter } from "../../../data/filter/advanced/plan";
import { workbookAdvancedFilterSettings } from "../../../data/filter/advanced/settings";
import type { WorkbookStructuredTable } from "../../../data/structured-table/types";
import { copyWorkbookAutoFilter, describeWorkbookAutoFilter, growWorkbookFilterRange, sameWorkbookAutoFilter } from "../../../data/filter/index";
import { sameWorkbookSortRange } from "../../../data/sort/state";
import type { WorkbookFormulaPlan } from "../../../formula/types";
import type { WorkbookAutoFilter, WorkbookFilterAction, WorkbookFilterChange, WorkbookFilterEffect } from "../../../data/types";
import { WorkbookError } from "../../../model/error";
import { parseWorkbookColumn, workbookColumns, workbookRangesOverlap, workbookRows } from "../../../model/range";
import type { WorkbookAddress, WorkbookCellChange, WorkbookRange } from "../../../model/types";
import { resolveWorkbookCellFormat } from "../../../presentation/format";
import { sourceWorkbookCellAppearance } from "../../../presentation/table/styles/source";
import { projectWorkbookStructuredTables } from "../../../presentation/table/styles/managed";
import type { WorkbookConditionalFormat } from "../../../presentation/conditional/types";
import type { WorkbookSheetAppearance } from "../../../presentation/types";
import type { createWorkbookOverlay } from "../../overlay";
import type { WorkbookDraftSource } from "../../types";
import { createWorkbookDraftColors } from "../../calculation/colors";
import { draftDataResult } from "../../calculation/draft-result";

/** @param scopes - Write ranges owned by the current draft. @param filters - Old and new criterion scopes. */
export function includeWorkbookFilterWriteScopes(scopes: WorkbookRange[], ...filters: (WorkbookAutoFilter | null | undefined)[]): void {
  // A filter changes worksheet row visibility across every column, including cells outside its own rectangle.
  for (const filter of filters) {
    if (!filter) continue;
    const { range } = filter;
    scopes.push(range);
    if (range.startRow < range.endRow) {
      scopes.push(Object.freeze({ ...range, startRow: range.startRow + 1, startColumn: 0, endColumn: workbookColumns - 1 }));
    }
  }
}

/** @param source - Published filter and write scopes. @param overlay - Inputs at this point of the draft.
 * @param scopes - Extra ranges revalidated after calculation. @param layout - Source styles mapped by prior draft edits.
 * @param conditional - Current conditional formats, including prior draft edits.
 * @param intersectsMerge - Reads merge geometry after any prior draft edits.
 * @returns Reversible worksheet filter changes. */
export function createWorkbookFilterDraft(source: WorkbookDraftSource, overlay: ReturnType<typeof createWorkbookOverlay>,
  scopes: WorkbookRange[], layout: ReadonlyMap<string, WorkbookSheetAppearance>,
  conditional: (sheetId: string) => readonly WorkbookConditionalFormat[], intersectsMerge: (range: WorkbookRange) => boolean) {
  const changes = new Map<string, WorkbookFilterChange>();
  const filterDate = new Date();

  /** @param sheetId - Target worksheet. @returns Filter at the current point in the draft. */
  function read(sheetId: string): WorkbookAutoFilter | null {
    const change = changes.get(sheetId);
    return change ? change.after : source.autoFilter(sheetId);
  }

  /** @param sheetId - Filter owner. @param after - Filter to install or remove.
   * @param fromInput - Whether an already authorized input only extended the range. @returns Whether the draft changed. */
  function write(sheetId: string, after: WorkbookAutoFilter | null, fromInput = false): boolean {
    const current = read(sheetId);
    if (sameWorkbookAutoFilter(current, after)) return false;
    if (!fromInput) includeWorkbookFilterWriteScopes(scopes, current, after);
    const before = source.autoFilter(sheetId);
    if (sameWorkbookAutoFilter(before, after)) changes.delete(sheetId);
    else changes.set(sheetId, Object.freeze({ sheetId, before, after }));
    return true;
  }

  /** @param action - Filter intent. @param target - Requested filter rectangle. @param current - Filter at this step.
   * @param inputsChanged - Whether formula results may be outdated. @param table - Staged native table style owner.
   * @returns Evaluated criteria and last-applied visibility. */
  function evaluate(action: WorkbookFilterAction, target: WorkbookRange, current: WorkbookAutoFilter | null,
    inputsChanged: boolean, table?: WorkbookStructuredTable): WorkbookAutoFilter | null {
    if (action.kind === "advanced") throw new WorkbookError("command-unavailable", "请在普通工作表区域应用高级筛选。");
    if (action.kind === "follow") throw new WorkbookError("command-unavailable", "普通工作表筛选可以随数据末行扩展。");
    if (action.kind === "remove" || action.kind !== "set" && !current) return null;
    const range = action.kind === "set" ? target : current!.range;
    const { sheetId } = range;
    const columns = action.kind === "set"
      ? action.columns.map(({ column, rule }) => ({ column: parseWorkbookColumn(column), rule }))
      : action.kind === "clear" ? [] : current!.columns;
    const usesColors = columns.some(({ rule }) => rule.kind === "color");
    const usesStyles = usesColors || columns.some(({ rule }) => rule.kind === "relativeDate" || rule.kind === "values" && rule.dates?.length);
    const sourceStyles = usesStyles ? source.appearance() : undefined;
    const positioned = sourceStyles && { ...sourceStyles, sheets: new Map([...sourceStyles.sheets, ...layout]) };
    const appearance = usesStyles && table ? projectWorkbookStructuredTables(positioned, [table]) : positioned;
    const usesIcons = columns.some(({ rule }) => rule.kind === "icon");
    const visuals = usesColors || usesIcons
      ? createWorkbookDraftColors(overlay, source, sheetId, conditional(sheetId), positioned, inputsChanged) : undefined;
    return resolveWorkbookFilter(range, columns, {
      dateSystem: source.dateSystem,
      /** @param row - Data row. @param column - Criteria column. @returns Result before visibility changes. */
      result(row, column) { return draftDataResult(overlay, source, { sheetId, row, column }, inputsChanged); },
      /** @param row - Data row. @param column - Criteria column. @returns Effective format at this draft step. */
      format(row, column) {
        const address: WorkbookAddress = { sheetId, row, column };
        return resolveWorkbookCellFormat(sourceWorkbookCellAppearance(appearance, address), overlay.get(address).format);
      },
      /** @param row - Data row. @param column - Criteria column. @param channel - Cell paint layer. @returns Paint at this draft step. */
      paint(row, column, channel) { return visuals?.paint({ sheetId, row, column }, channel); },
      /** @param row - Data row. @param column - Criteria column. @returns Its glyph at this draft step. */
      icon(row, column) { return visuals?.icon({ sheetId, row, column }) ?? null; }
    }, filterDate);
  }

  /** @param range - Current filter aperture. @param tables - Native table ranges on this worksheet.
   * @returns Scope including authored inputs after blank rows, when present. */
  function throughUsedRows(range: WorkbookRange, tables: readonly WorkbookRange[]): WorkbookRange {
    const limit = growWorkbookFilterRange(range, workbookRows - 1, tables).endRow;
    if (limit === range.endRow) return range;
    let last = range.endRow;
    for (const { row } of overlay.inputsInRange({ ...range, startRow: range.endRow + 1, endRow: workbookRows - 1, startColumn: 0, endColumn: workbookColumns - 1 })) {
      last = Math.max(last, row);
      if (last >= limit) return Object.freeze({ ...range, endRow: limit });
    }
    return growWorkbookFilterRange(range, last, []);
  }

  return {
    read, write, evaluate,
    /** @returns Final net differences per worksheet, in transaction order. */
    changes: () => Object.freeze([...changes.values()]),
    /** @param action - Filter intent. @param target - Header and data range. @param inputsChanged - Whether formula results may be outdated.
     * @param tables - Native table barriers. @returns Whether this action changed, or a calculated plan to apply. */
    apply(action: WorkbookFilterAction, target: WorkbookRange, inputsChanged: boolean, tables: readonly WorkbookRange[]): boolean | WorkbookFormulaPlan<boolean> {
      const { sheetId } = target;
      const current = read(sheetId);
      if (action.kind === "clear" && current?.advanced) return write(sheetId, null);
      if (action.kind === "advanced" || action.kind === "reapply" && current?.advanced) {
        const range = action.kind === "advanced" ? target : current!.range;
        const advanced = action.kind === "advanced" ? workbookAdvancedFilterSettings(range, action.options) : current!.advanced!;
        if (tables.some(table => workbookRangesOverlap(range, table))) {
          throw new WorkbookError("command-unavailable", "原区域高级筛选需要普通单元格区域。可将筛选结果复制到表外。");
        }
        const plan = planWorkbookAdvancedFilter(range, advanced, {
          dateSystem: source.dateSystem, intersectsMerge,
          /** @param address - Authored criterion. @returns The actual formula or literal in the draft. */
          input: address => overlay.get(address).input,
          /** @param address - Source or criterion cell. @returns The result for this draft step. */
          result: address => draftDataResult(overlay, source, address, inputsChanged, true)
        });
        return {
          probes: plan.probes,
          /** @param matches - Formula outcomes at the unfiltered-by-this-command checkpoint. @returns Whether the filter changed. */
          complete(matches) {
            const kept = new Set(plan.complete(matches).rows);
            const hiddenRows = [];
            for (let row = range.startRow + 1; row <= range.endRow; row++) if (!kept.has(row)) hiddenRows.push(row);
            return write(sheetId, copyWorkbookAutoFilter({ range, advanced, columns: [], hiddenRows }));
          }
        };
      }
      if (action.kind === "follow") {
        if (!current || current.advanced || !sameWorkbookSortRange(current.range, target)) {
          throw new WorkbookError("invalid-input", "请使用当前工作表筛选的完整范围。");
        }
        const range = action.followUsedRows ? throughUsedRows(current.range, tables) : current.range;
        return write(sheetId, copyWorkbookAutoFilter({ ...current, range, followUsedRows: action.followUsedRows }));
      }
      const follow = current && (action.kind !== "set" || sameWorkbookSortRange(current.range, target)) ? current.followUsedRows : undefined;
      const captured = action.kind === "set" ? target : current?.range ?? target;
      const range = follow && (action.kind === "set" || action.kind === "reapply") ? throughUsedRows(captured, tables) : captured;
      const after = evaluate(action, range, current && { ...current, range }, inputsChanged);
      return write(sheetId, after && follow !== undefined ? copyWorkbookAutoFilter({ ...after, followUsedRows: follow }) : after);
    },
    /** @param changes - Net authored updates in the transaction. @param tables - Finds barriers for an affected sheet.
     * @returns The worksheet ranges extended by this input batch. */
    followInputs(changes: readonly WorkbookCellChange[], tables: (sheetId: string) => readonly WorkbookRange[]): readonly WorkbookRange[] {
      const lastRows = new Map<string, number>();
      for (const { address: { sheetId, row }, before, after } of changes) {
        if (before || !after) continue;
        const filter = read(sheetId);
        if (filter?.followUsedRows && row > filter.range.endRow) lastRows.set(sheetId, Math.max(row, lastRows.get(sheetId) ?? -1));
      }
      const extended: WorkbookRange[] = [];
      for (const [sheetId, last] of lastRows) {
        const current = read(sheetId)!;
        const range = growWorkbookFilterRange(current.range, last, tables(sheetId));
        // A previously enabled follow mode changes only its aperture here, so the authorized input owns this patch.
        if (range !== current.range && write(sheetId, Object.freeze({ ...current, range }), true)) extended.push(range);
      }
      return extended;
    }
  };
}

/** @param changes - Exact changes to filters. @returns Compact visibility information for the editing client. */
export function workbookFilterEffects(changes: readonly WorkbookFilterChange[] = []): { readonly filterEffects?: readonly WorkbookFilterEffect[] } {
  if (!changes.length) return {};
  return { filterEffects: Object.freeze(changes.map(({ sheetId, before, after }) => Object.freeze({
    sheetId, before: before && describeWorkbookAutoFilter(before), after: after && describeWorkbookAutoFilter(after)
  }))) };
}

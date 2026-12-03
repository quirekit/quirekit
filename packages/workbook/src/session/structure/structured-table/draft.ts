import { v4 as uuidv4 } from "uuid";
import { sameWorkbookAutoFilter } from "../../../data/filter";
import { sameWorkbookSortState } from "../../../data/sort/state";
import type { WorkbookSortState, WorkbookStructuredTableSortScope } from "../../../data/sort/types";
import { copyWorkbookStructuredTable, sameWorkbookStructuredTable, workbookStructuredTableFilterRange } from "../../../data/structured-table/model";
import { resizeWorkbookStructuredTableSorts } from "../../../data/structured-table/sort";
import type { WorkbookStructuredTable, WorkbookStructuredTableChange, WorkbookStructuredTableOptions, WorkbookTableTotalsOptions } from "../../../data/structured-table/types";
import type { WorkbookFilterAction } from "../../../data/types";
import type { WorkbookDefinedName } from "../../../formula/names/types";
import { createWorkbookTableConversionRewrite } from "../../../formula/tables/conversion";
import { createWorkbookStructuredTableRewrite } from "../../../formula/tables/rewrite";
import { WorkbookError } from "../../../model/error";
import { copyWorkbookCell } from "../../../model/cell";
import { workbookRangeContains, workbookRangesOverlap, workbookRangeSize, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../../model/types";
import { projectWorkbookStructuredTables } from "../../../presentation/table/styles/managed";
import { workbookSourceTableAt } from "../../../presentation/table/styles/source";
import type { WorkbookAppearance } from "../../../presentation/types";
import { worksheetWriteRange } from "../../../structure/worksheets";
import type { createWorkbookOverlay } from "../../overlay";
import type { WorkbookDraftSource } from "../../types";
import { type createWorkbookFilterDraft, includeWorkbookFilterWriteScopes } from "../data/filter";
import { preserveWorkbookTableFormats } from "./conversion";
import { createWorkbookTableHeadingEditor, writeWorkbookTableHeadings } from "./headings";
import { editWorkbookTableTotals, rewriteWorkbookHiddenTableTotals } from "./totals";

/** @param overlay - Current sparse edit. @param source - Committed definitions and authorization.
 * @param extraScopes - Additional write ranges owned by the command. @param names - Current shared name catalog.
 * @param evaluate - Shared worksheet filter evaluator.
 * @returns Ordered table changes made in the same draft as cell input. */
export function createWorkbookStructuredTableDraft(overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource,
  extraScopes: WorkbookRange[], names: () => readonly WorkbookDefinedName[], evaluate: ReturnType<typeof createWorkbookFilterDraft>["evaluate"]) {
  const original = source.structuredTables();
  const originalById = new Map(original.map(table => [table.id, table]));
  let current: Map<string, WorkbookStructuredTable> | undefined;

  /** @param range - Proposed table rectangle. @param options - New or existing native table properties.
   * @param inputsChanged - Whether formula values in the draft may require recalculation.
   * @returns Whether anything changed in the draft. */
  function edit(range: WorkbookRange, options: WorkbookStructuredTableOptions, inputsChanged: boolean): boolean {
    current ??= new Map(original.map(table => [table.id, table]));
    const before = options.id ? current.get(options.id) : undefined;
    if (options.id && !before) throw new WorkbookError("invalid-input", "请选择仍可管理的原生表格。");
    if (before && (before.range.sheetId !== range.sheetId || range.startRow !== before.range.startRow
      || !workbookRangesOverlap(range, before.range))) throw new WorkbookError("invalid-input", "调整后的范围须保留表头行并和原范围重叠。");
    const shapeChanged = !before || range.startColumn !== before.range.startColumn || range.endColumn !== before.range.endColumn
      || range.endRow !== before.range.endRow;
    if (shapeChanged && (range.startRow === range.endRow || before && (!before.header || before.totals))) {
      throw new WorkbookError("command-unavailable", "建表或调整范围需要表头和数据行，带合计行的表仅可修改名称。");
    }
    if (shapeChanged && workbookRangeSize(range) > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "请缩小本次结构化表的范围。");
    const areas = overlay.hasCreatedSheet(range.sheetId) ? [] : [range, ...(before ? [before.range] : [])];
    source.authorize(areas);

    const occupied = new Set(names().map(entry => entry.name.toUpperCase()));
    const retained = source.appearance();
    for (const sheet of retained?.sheets.values() ?? []) for (const table of sheet.tables ?? []) {
      if (table.id && (current.has(table.id) || originalById.has(table.id))) continue;
      occupied.add(table.name.toUpperCase());
      if (workbookRangesOverlap(range, table.range)) throw new WorkbookError("invalid-input", "范围内已有原生表格。");
    }
    for (const table of current.values()) if (table !== before) {
      occupied.add(table.name.toUpperCase());
      if (workbookRangesOverlap(range, table.range)) throw new WorkbookError("invalid-input", "范围内已有原生表格。");
    }
    let number = 1;
    while (occupied.has(`TABLE${number}`)) number++;
    const name = options.name ?? before?.name ?? `Table${number}`;
    if (occupied.has(name.toUpperCase())) throw new WorkbookError("invalid-input", "工作簿内已使用该表名或定义名称。");
    const columns = shapeChanged ? writeWorkbookTableHeadings(overlay, range) : before!.columns;
    if (before && shapeChanged && before.columns.some((title, index) => {
      const kept = columns[before.range.startColumn + index - range.startColumn];
      return kept !== undefined && kept !== title;
    })) throw new WorkbookError("command-unavailable", "调整范围时请保留已有的列标题。");
    const next = { id: before?.id ?? uuidv4(), name, range, columns,
      header: before?.header ?? true, totals: before?.totals ?? false, showFilter: options.showFilter ?? before?.showFilter ?? true };
    let filter = next.showFilter ? before?.filter : undefined;
    if (filter && shapeChanged) {
      const scope = workbookStructuredTableFilterRange(next);
      const prior = { range: scope, columns: filter.columns.filter(({ column }) => column >= scope.startColumn && column <= scope.endColumn), hiddenRows: [] };
      filter = evaluate({ kind: "reapply" }, scope, prior, inputsChanged, next) ?? undefined;
    }
    const after = copyWorkbookStructuredTable({ ...next, filter, sorts: resizeWorkbookStructuredTableSorts(before?.sorts, next),
      hiddenTotals: before?.hiddenTotals?.filter(entry => entry.column >= range.startColumn && entry.column <= range.endColumn) });
    if (before && sameWorkbookStructuredTable(before, after)) return false;

    current.set(after.id, after);
    if (before && (before.name !== name || !workbookRangeContains(range, before.range))) {
      rewriteFormulas([createWorkbookStructuredTableRewrite(before, after)]);
    }
    extraScopes.push(...areas);
    if (!sameWorkbookAutoFilter(before?.filter, after.filter)) includeWorkbookFilterWriteScopes(extraScopes, before?.filter, after.filter);
    return true;
  }

  /** @param id - Known structured table. @param scope - Owner of the saved rule. @param state - Applied data-body criteria. */
  function saveSort(id: string, scope: WorkbookStructuredTableSortScope, state: WorkbookSortState): void {
    current ??= new Map(original.map(table => [table.id, table]));
    const before = current.get(id);
    if (!before) throw new WorkbookError("command-unavailable", "请选择可编辑的原生表。");
    if (sameWorkbookSortState(before.sorts?.[scope], state)) return;
    current.set(id, copyWorkbookStructuredTable({ ...before, sorts: { ...before.sorts, [scope]: state } }));
  }

  /** @param id - Editable table identity. @param target - Exact native filter range.
   * @param action - Change to its criteria. @param inputsChanged - Whether formula values in the draft may be stale.
   * @returns Whether the table filter changed. */
  function filter(id: string, target: WorkbookRange, action: WorkbookFilterAction, inputsChanged: boolean): boolean {
    current ??= new Map(original.map(table => [table.id, table]));
    const before = current.get(id);
    if (!before?.showFilter) throw new WorkbookError("command-unavailable", "请选择启用了筛选按钮的原生表。");
    const range = workbookStructuredTableFilterRange(before);
    if (!workbookRangeContains(range, target) || !workbookRangeContains(target, range)) {
      throw new WorkbookError("invalid-input", "请使用原生表当前的筛选范围。");
    }
    const applied = evaluate(action, range, before.filter ?? null, inputsChanged, before);
    const active = applied?.columns.length ? applied : undefined;
    if (sameWorkbookAutoFilter(before.filter, active)) return false;
    current.set(id, copyWorkbookStructuredTable({ ...before, filter: active }));
    includeWorkbookFilterWriteScopes(extraScopes, before.filter, applied);
    return true;
  }

  /** @param rewrites - Bindings changed by one command. @param authored - Newly supplied formulas that use the final titles. */
  function rewriteFormulas(rewrites: readonly ReturnType<typeof createWorkbookStructuredTableRewrite>[],
    authored?: (address: WorkbookAddress) => boolean): void {
    // Only a changed binding opens the sparse workbook scan. Effective formats and links stay on their original cells.
    for (const { id: sheetId } of overlay.worksheetList()) for (const { row, column, input } of overlay.inputsInRange(worksheetWriteRange(sheetId))) {
      if (input.kind !== "formula") continue;
      const address = { sheetId, row, column };
      if (authored?.(address)) continue;
      const formula = rewrites.reduce((value, rewrite) => rewrite(value, address), input.formula);
      if (formula === input.formula) continue;
      if (!overlay.hasCreatedSheet(sheetId)) {
        const scope = { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
        source.authorize([scope]);
        extraScopes.push(scope);
      }
      overlay.set({ ...overlay.get(address), input: copyWorkbookCell({ kind: "formula", formula }) });
    }
    for (const table of current?.values() ?? []) {
      const next = rewriteWorkbookHiddenTableTotals(table, rewrites);
      if (next === table) continue;
      source.authorize([table.range]);
      extraScopes.push(table.range);
      current!.set(next.id, next);
    }
  }

  /** @returns Native definitions at the current step of the draft. */
  function list(): Iterable<WorkbookStructuredTable> { return current?.values() ?? original; }

  const headings = createWorkbookTableHeadingEditor(overlay, list, table => {
    current ??= new Map(original.map(entry => [entry.id, entry]));
    current.set(table.id, table);
  }, rewriteFormulas);

  return {
    edit, filter, headings, list, saveSort,
    /** @param target - A cell or region within the table. @param id - Stable table identity.
     * @param appearance - Positioned source styles at this command. @returns The rewriter for dependent rules. */
    convert(target: WorkbookRange, id: string, appearance: WorkbookAppearance | undefined) {
      current ??= new Map(originalById);
      const table = current.get(id);
      if (!table || !workbookRangeContains(table.range, target)) throw new WorkbookError("invalid-input", "请选择待转换的原生表中的地址。");
      const { range } = table;
      if (workbookRangeSize(range) > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "原生表超出一次转换可保留格式的格数上限。");
      if (!overlay.hasCreatedSheet(range.sheetId)) {
        source.authorize([range]);
        extraScopes.push(range);
      }
      const styled = projectWorkbookStructuredTables(appearance, [...current.values()], "replace");
      const native = workbookSourceTableAt(styled?.sheets.get(range.sheetId), { sheetId: range.sheetId, row: range.startRow, column: range.startColumn });
      if (!styled || native?.id !== id) throw new WorkbookError("command-unavailable", "无法读出待转换表的单元格格式。");
      preserveWorkbookTableFormats(styled, range, overlay);
      const { rewrite, rewriteNames } = createWorkbookTableConversionRewrite(native, styled, overlay.worksheetList(), names());
      current.delete(id);
      rewriteFormulas([rewrite]);
      includeWorkbookFilterWriteScopes(extraScopes, table.filter, undefined);
      return rewriteNames;
    },
    /** @param target - Address in the table. @param options - Requested totals row and aggregates.
     * @param shift - Canonical movement of cells below the table. @returns Whether totals changed. */
    totals(target: WorkbookRange, options: WorkbookTableTotalsOptions, shift: Parameters<typeof editWorkbookTableTotals>[5]): boolean {
      current ??= new Map(original.map(table => [table.id, table]));
      const before = current.get(options.id);
      const { definition, changedInputs } = editWorkbookTableTotals(before, target, options, overlay, ranges => {
        source.authorize(ranges);
        extraScopes.push(...ranges);
      }, shift);
      if (definition !== before) current.set(definition.id, definition);
      return changedInputs;
    },
    /** @returns Reversible definitions which differ from the committed workbook. */
    changes(): readonly WorkbookStructuredTableChange[] {
      if (!current) return [];
      const ids = new Set([...originalById.keys(), ...current.keys()]);
      return Object.freeze([...ids].flatMap(id => {
        const before = originalById.get(id) ?? null, after = current!.get(id) ?? null;
        return sameWorkbookStructuredTable(before, after) ? [] : [Object.freeze({ id, before, after })];
      }));
    }
  };
}

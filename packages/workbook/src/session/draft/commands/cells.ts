import { workbookFillLayout } from "../../../data/fill/layout";
import { exactReplacementInputs } from "../../../data/search/areas";
import { planWorkbookReplacements } from "../../../data/search/replace";
import { applyWorkbookPaste } from "../../../commands/cell/paste";
import { workbookRangeBorderMatrix } from "../../../presentation/borders/matrix";
import type { WorkbookPasteOptions } from "../../../commands/cell/types";
import type { WorkbookCommandContext } from "../../../commands/types";
import { indexWorkbookValidationRules } from "../../../data/validation/lookup";
import { WorkbookError } from "../../../model/error";
import { workbookRangesOverlap } from "../../../model/range";
import { workbookDecimalPaste } from "../../../presentation/number-format/command";
import { workbookTableStylePaste } from "../../../presentation/table-style/command";
import { applyWorkbookFill } from "../../structure/fill";
import { createWorkbookDraftTableReader } from "../../structure/assembly/reader";
import { createWorkbookRuleTransfer } from "../../structure/rules/formulas";
import { transferWorkbookCells } from "../../structure/transfer";
import type { WorkbookWholeCommandContext } from "../../../commands/types";
import type { WorkbookDraftModel, WorkbookDraftScope, WorkbookRangeDraft } from "../types";

/**
 * Binds cell and formatting operations to the authorized destination.
 * @param model - Candidate for the edit.
 * @param scope - Current visibility operations.
 * @param range - Checked cell inputs and destination.
 * @param includeImageAssets - Stages media used by pasted inputs.
 * @param recordFill - Whether the host can use the single fill operation for projection.
 * @returns Cell operations for this range.
 */
export function createWorkbookCellDraftCommands(
  model: WorkbookDraftModel, scope: WorkbookDraftScope, range: WorkbookRangeDraft,
  includeImageAssets: WorkbookWholeCommandContext["includeImageAssets"], recordFill: boolean
): Pick<WorkbookCommandContext, "paste" | "fill" | "moveCells" | "replaceMatchingCells" | "defineName" | "removeName" | "rangeBorders" | "tableStyle" | "adjustDecimals"> {
  const { source, flags, overlay, extraScopes, merges, structuredTables, layout, searchBudget, names, validations } = model;
  const { filteredRows, hiddenByLayout } = scope;
  const { target, sheetId, inputs } = range;

    /** @param options - Authorized input and style matrix for this command's target. */
    function paste(options: WorkbookPasteOptions): void {
      applyWorkbookPaste(target, options, { ...inputs, translateFormula: source.translate, includeImageAssets }, ranges => {
        source.authorize(ranges);
        for (const range of ranges) extraScopes.push(range);
      });
    }

  return {
    paste,
    /** @param options - Fill mode, sample length and direction. */
    fill(options) {
      const ranges = workbookFillLayout(target, options, filteredRows(sheetId), (axis, index) => hiddenByLayout(sheetId, axis, index));
      if (merges.overlapping(target).some(merge => ranges.intersects(merge))
        || source.formulaSpills().some(spill => ranges.intersects(spill.range))) {
        throw new WorkbookError("command-unavailable", "请避开合并格和动态数组结果再填充。");
      }
      if (options.mode !== "formats") {
        for (const table of structuredTables.list()) {
          if (table.header && ranges.intersects({ ...table.range, endRow: table.range.startRow }, true)
            || table.totals && ranges.intersects({ ...table.range, startRow: table.range.endRow }, true)) {
            throw new WorkbookError("command-unavailable", "请避开原生表的标题和汇总行再填充。");
          }
        }
      }
      const original = source.appearance();
      const appearance = original && layout.size ? { ...original, sheets: new Map([...original.sheets, ...layout]) } : original;
      const changed = applyWorkbookFill(overlay, source, appearance, ranges, options);
      if (recordFill) {
        flags.fill = Object.freeze({ target, options: Object.freeze({ ...options,
          ...(options.rowOffsets && { rowOffsets: Object.freeze([...options.rowOffsets]) }),
          ...(options.skipRowOffsets && { skipRowOffsets: Object.freeze([...options.skipRowOffsets]) }) }),
          ...(ranges.hasGaps && { hasGaps: true }) });
      }
      flags.inputsChanged ||= changed;
      for (const write of ranges.writes) extraScopes.push(write);
    },
    /** @param from - Source of the values, formulas and styles to move. */
    moveCells(from) {
      for (const range of [from, target]) {
        if (merges.overlapping(range).length) throw new WorkbookError("command-unavailable", "剪切和粘贴区域不能包含合并单元格。");
        if (source.formulaSpills().some(spill => workbookRangesOverlap(spill.range, range))) {
          throw new WorkbookError("command-unavailable", "剪切和粘贴区域不能包含动态数组结果。");
        }
      }
      for (const table of structuredTables.list()) {
        const { startRow, endRow } = table.range;
        const header = { ...table.range, endRow: startRow };
        const totals = { ...table.range, startRow: endRow };
        if ([from, target].some(range => table.header && workbookRangesOverlap(range, header)
          || table.totals && workbookRangesOverlap(range, totals))) {
          throw new WorkbookError("command-unavailable", "请避开原生表的标题行和汇总行，再剪切粘贴。");
        }
      }
      const workbookAppearance = source.appearance();
      const appearance = workbookAppearance && layout.size ? { ...workbookAppearance, sheets: new Map([...workbookAppearance.sheets, ...layout]) }
        : workbookAppearance;
      const writes = transferWorkbookCells(overlay, source, appearance, from, target, structuredTables.rewriteColumnFormulas, names.read());
      if (writes.length) {
        const movement = createWorkbookRuleTransfer(from, target, overlay.sheetName, source);
        validations.transfer(movement);
        model.conditional.transfer(movement);
        model.comments.transfer(from, target);
        names.transfer(from, target);
        model.charts.transferBindings(from, target);
      }
      extraScopes.push(...writes);
      flags.inputsChanged ||= writes.length > 0;
    },
    /** @param options - Search and replacement options for authored inputs. */
    replaceMatchingCells(options) {
      const cells = options.onlyCells
        ? exactReplacementInputs(target, options.onlyCells, address => overlay.get(address).input, searchBudget.cell)
        : overlay.inputsInRange(target);
      const changes = planWorkbookReplacements(cells, options, searchBudget);
      const scopes = changes.map(({ row, column }) =>
        ({ sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column }));
      source.authorize(scopes);
      for (const { row, column, input } of changes) inputs.set(row, column, input);
      for (const scope of scopes) extraScopes.push(scope);
    },
    /** @param options - Definition to add or replace. */
    defineName(options) { if (names.define(options, target)) flags.inputsChanged = true; },
    /** @param id - Definition to remove. */
    removeName(id) { names.remove(id); flags.inputsChanged = true; },
    /** @param options - Border edges to change. */
    rangeBorders(options) {
      const matrix = workbookRangeBorderMatrix(target, options, merges.overlapping(target));
      if (matrix) paste(matrix);
    },
    /** @param options - Table style to apply to visible rows. */
    tableStyle(options) {
      const formats = workbookTableStylePaste(target, options, filteredRows(sheetId));
      if (formats) paste(formats);
    },
    /** @param delta - Change in displayed precision. */
    adjustDecimals(delta) {
      const reader = createWorkbookDraftTableReader(overlay, source, layout, filteredRows, hiddenByLayout, merges.overlapping, flags.inputsChanged);
      const progress = indexWorkbookValidationRules(validations.read(sheetId).filter(rule => rule.definition.type === "progress"));
      const formats = workbookDecimalPaste(target, delta, filteredRows(sheetId), reader,
        address => merges.covered(address) || Boolean(progress(sheetId, address.row, address.column)));
      if (formats) paste(formats);
    },
  };
}

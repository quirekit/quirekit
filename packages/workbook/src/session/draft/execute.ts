import { workbookDashboardCommands } from "../../presentation/dashboard/commands";
import { workbookWorksheetCommands } from "../../commands/worksheets";
import { workbookFilterHidesRows } from "../../data/visibility";
import { WorkbookPredicateCalculationRequired } from "../../formula/predicate";
import type { WorkbookFormulaPlan } from "../../formula/types";
import type { createWorkbookCommands } from "../../commands/registry";
import { WorkbookError } from "../../model/error";
import { workbookRangesOverlap } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { workbookOverlayRange } from "../overlay-range";
import { isWorkbookRelocationCommand } from "../ranges";
import type { WorkbookEdit } from "../types";
import type { WorkbookWholeCommandContext } from "../../commands/types";
import { createWorkbookAttachmentDraftCommands } from "./commands/attachments";
import { createWorkbookAxisDraftCommands } from "./commands/axes";
import { createWorkbookCellDraftCommands } from "./commands/cells";
import { createWorkbookDataDraftCommands } from "./commands/data";
import type { WorkbookDraftModel, WorkbookDraftScope } from "./types";
import { createWorkbookWorksheetDraftCommands } from "./commands/worksheets";

/**
 * Resolves range commands against the current overlay before advancing the edit.
 * @param commands - Validating command registry.
 * @param model - Candidate for the edit.
 * @param scope - Visibility and formula relocation operations.
 * @param whole - Ports available to both workbook and range commands.
 * @returns Executor that returns a deferred operation when formula criteria have to be calculated.
 */
export function createWorkbookRangeDraftExecutor(
  commands: ReturnType<typeof createWorkbookCommands>, model: WorkbookDraftModel, scope: WorkbookDraftScope,
  whole: WorkbookWholeCommandContext
) {
  const { overlay, flags, source, layout, merges, names, structuredTables } = model;
  const originalAppearance = source.appearance();

  /** @param call - Native range command. @param target - Its checked destination.
   * @returns Deferred mutation when the command requires formula probe results. */
  return function execute(call: WorkbookEdit["commands"][number], target: WorkbookRange): WorkbookFormulaPlan<void> | undefined {
    const { sheetId } = target;
    const sheetName = overlay.sheetName(sheetId);

    if (call.name === "insertCellLineBreaks") {
      const { startRow, startColumn } = target;
      if (scope.hiddenByLayout(sheetId, "row", startRow) || scope.hiddenByLayout(sheetId, "column", startColumn)
        || workbookFilterHidesRows(target, scope.filteredRows(sheetId))) {
        throw new WorkbookError("invalid-input", "Choose a visible text cell for line breaks.");
      }
      if ([...structuredTables.list()].some(({ range, header, totals }) => workbookRangesOverlap(range, target)
        && (header && startRow === range.startRow || totals && startRow === range.endRow))) {
        throw new WorkbookError("invalid-input", "Keep native table headers and totals intact. Choose a text cell in the body.");
      }
    }

    flags.authored = !isWorkbookRelocationCommand(call.name);
    flags.formulaAuthored = flags.authored || call.name === "duplicateWorksheet";
    const { params } = call;
    const rowAppend = (call.name === "setCells" || call.name === "pasteCells") && params !== null && typeof params === "object"
      && "expandTable" in params && params.expandTable === true ? structuredTables.appendRows(target, scope.canAppendTableRows) : undefined;
    const stagedSheet = layout.get(sheetId);
    const appearance = originalAppearance && stagedSheet
      ? { ...originalAppearance, sheets: new Map([[sheetId, stagedSheet]]) } : originalAppearance;
    const cells = workbookOverlayRange(overlay, target, call.name, merges.covered, (address, input, changed) => {
      flags.inputsChanged ||= changed;
      rowAppend?.record(address, input, changed);
    }, names.read, appearance);
    const headingEdit = structuredTables.headings(call.name, target, cells);
    const inputs = headingEdit?.inputs ?? cells;
    let pending: WorkbookFormulaPlan<void> | undefined;

    /** @param plan - Pure command preparation. @param apply - Completes this command at its current checkpoint. */
    function applyCalculated<Result>(plan: WorkbookFormulaPlan<Result>, apply: (result: Result) => void): void {
      if (!plan.probes.length) { apply(plan.complete([])); return; }
      if (flags.inputsChanged) throw new WorkbookPredicateCalculationRequired();
      // Stop this draft step before a filter or copy can write, so subsequent commands see its resolved result.
      pending = {
        probes: plan.probes,
        /** @param matches - Settled predicates for the command's exact inputs. */
        complete: matches => apply(plan.complete(matches))
      };
    }

    if (overlay.worksheetList().find(sheet => sheet.id === sheetId)?.dashboard
      && !Object.hasOwn(workbookDashboardCommands, call.name) && !Object.hasOwn(workbookWorksheetCommands, call.name)) {
      throw new WorkbookError("command-unavailable", "仪表盘通过组件命令编辑。");
    }
    const range = { target, sheetId, sheetName, inputs };
    const recordFill = flags.singleCommand && call.name === "fillCells" && commands.usesExactScope(call.name);
    const info = commands.execute(call, {
      target,
      ...whole,
      translateFormula: source.translate,
      ...inputs,
      ...createWorkbookCellDraftCommands(model, scope, range, whole.includeImageAssets, recordFill),
      ...createWorkbookAxisDraftCommands(model, scope, range),
      ...createWorkbookWorksheetDraftCommands(model, range),
      ...createWorkbookDataDraftCommands(model, scope, range, applyCalculated),
      ...createWorkbookAttachmentDraftCommands(model, scope, range)
    });
    if (headingEdit?.apply()) flags.inputsChanged = true;
    rowAppend?.apply();
    if (info.risk === "policy") flags.risk = "policy";
    return pending;
  }
}

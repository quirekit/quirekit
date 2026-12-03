import { workbookDashboardCommands } from "../../presentation/dashboard/commands";
import { workbookWorksheetCommands } from "../../commands/worksheets";
import { WorkbookPredicateCalculationRequired } from "../../formula/predicate";
import type { WorkbookFormulaPlan } from "../../formula/types";
import type { createWorkbookCommands } from "../../commands/registry";
import { WorkbookError } from "../../model/error";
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
  const { overlay, flags, source, merges, names, structuredTables } = model;

  /** @param call - Native range command. @param target - Its checked destination.
   * @returns Deferred mutation when the command requires formula probe results. */
  return function execute(call: WorkbookEdit["commands"][number], target: WorkbookRange): WorkbookFormulaPlan<void> | undefined {
    const { sheetId } = target;
    const sheetName = overlay.sheetName(sheetId);

    flags.authored = !isWorkbookRelocationCommand(call.name);
    flags.formulaAuthored = flags.authored || call.name === "duplicateWorksheet";
    const cells = workbookOverlayRange(overlay, target, call.name, merges.covered, () => { flags.inputsChanged = true; }, names.read);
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
    if (info.risk === "policy") flags.risk = "policy";
    return pending;
  }
}

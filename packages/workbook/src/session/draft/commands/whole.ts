import { copyWorkbookCalculationSettings, sameWorkbookFormulaCalculation } from "../../../formula/settings/model";
import type { WorkbookCalculationSettings } from "../../../formula/settings/types";
import { editWorkbookExternalLink } from "../../../formula/external-links/changes";
import type { WorkbookExternalLinkEdit } from "../../../formula/external-links/types";
import type { createWorkbookCommands } from "../../../commands/registry";
import { WorkbookError } from "../../../model/error";
import type { WorkbookRasterAsset } from "../../../presentation/image/types";
import { patchWorkbookWorksheetView } from "../../../presentation/view/settings";
import { worksheetWriteRange } from "../../../structure/worksheets";
import type { WorkbookEdit } from "../../types";
import type { WorkbookWholeCommandContext } from "../../../commands/types";
import { roundWorkbookDraftNumbers } from "../precision";
import type { WorkbookDraftModel } from "../types";

/**
 * Builds workbook-wide command ports that range commands can reuse.
 * @param commands - Registry that validates and runs native commands.
 * @param model - Candidate for the edit.
 * @returns The shared ports and direct execution of workbook commands.
 */
export function createWorkbookWholeDraftCommands(commands: ReturnType<typeof createWorkbookCommands>, model: WorkbookDraftModel) {
  const { source, flags, calculation, overlay, roundInput, views, imageAssets, extraScopes } = model;
  const context: WorkbookWholeCommandContext = {
    setCalculationSettings,
    recalculate: requestRecalculation,
    includeImageAssets,
    setWorkbookBackground,
    setExternalWorkbookLink
  };

  /** @param resources - Local media staged with the candidate's inputs. */
  function includeImageAssets(resources: readonly WorkbookRasterAsset[]): void {
    for (const resource of resources) imageAssets.push(resource);
  }

  /** @param backgroundAssetId - Same repeating resource for all sheets at this point in the draft. */
  function setWorkbookBackground(backgroundAssetId: string | undefined): void {
    const scopes = overlay.worksheetList().map(({ id }) => worksheetWriteRange(id));
    source.authorize(scopes);
    for (const scope of scopes) {
      const before = views.read(scope.sheetId);
      if (views.write(scope.sheetId, patchWorkbookWorksheetView(before, { backgroundAssetId }))) extraScopes.push(scope);
    }
  }

  /** @param settings - Explicit changes to the workbook calculation policy. */
  function setCalculationSettings(settings: Partial<WorkbookCalculationSettings>): void {
    const previous = calculation.settings;
    const enteringManual = settings.mode === "manual" && previous.mode !== "manual";
    const next = copyWorkbookCalculationSettings({
      ...previous, ...(enteringManual && { recalculateBeforeSave: true }), ...settings
    });
    if (previous.precisionAsDisplayed !== next.precisionAsDisplayed) {
      const scopes = overlay.worksheetList().map(({ id }) => worksheetWriteRange(id));
      source.authorize(scopes);
      if (next.precisionAsDisplayed) {
        // The workbook policy applies to numeric constants in generated regions as well.
        // Whole-workbook authorization still applies to the resulting patch.
        const authored = flags.authored;
        flags.authored = false;
        try { roundWorkbookDraftNumbers(overlay, roundInput, scopes); }
        finally { flags.authored = authored; }
      }
      extraScopes.push(...scopes);
    }
    calculation.settings = next;
    flags.inputsChanged ||= !sameWorkbookFormulaCalculation(calculation.originalSettings, calculation.settings);
  }

  /** @param sheetId - Worksheet to calculate, or undefined for the entire workbook. */
  function requestRecalculation(sheetId?: string): void {
    if (!flags.singleCommand || calculation.recalculation) {
      throw new WorkbookError("invalid-input", "Run an explicit recalculation as its own workbook command.");
    }
    if (sheetId !== undefined) overlay.sheetName(sheetId);
    const scopes = sheetId === undefined
      ? source.worksheetList().map(sheet => worksheetWriteRange(sheet.id))
      : [worksheetWriteRange(sheetId)];
    source.authorize(scopes);
    let formulaCount = 0;
    for (const scope of scopes) {
      for (const { input } of source.inputsInRange(scope)) if (input.kind === "formula") formulaCount++;
    }
    if (formulaCount) calculation.recalculation = Object.freeze({ ...(sheetId === undefined ? {} : { sheetId }), formulaCount });
    extraScopes.push(...scopes);
  }

  /** @param call - A native workbook command. @param target - The checked original target, including legacy addresses. */
  function executeWhole(call: WorkbookEdit["commands"][number], target: WorkbookEdit["commands"][number]["target"]): void {
    if (target !== "workbook") overlay.sheetName(target.sheetId);
    const info = commands.execute(call, { ...context });
    if (info.risk === "policy") flags.risk = "policy";
  }

  /** @param edit - Reviewed cache update supplied by the host. */
  function setExternalWorkbookLink(edit: WorkbookExternalLinkEdit): void {
    calculation.externalLinks = editWorkbookExternalLink(calculation.externalLinks, edit);
  }

  return { context, execute: executeWhole };
}

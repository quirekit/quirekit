import { getCommandDescription } from "@quirekit/extension-authoring";
import { Check } from "typebox/value";
import { workbookTableAssemblyCommands } from "../data/assembly/commands";
import { workbookCleanupCommands } from "../data/cleanup/commands";
import { workbookPivotCommands } from "../data/pivot/commands";
import { workbookStructuredTableCommands } from "../data/structured-table/commands";
import { workbookCommentCommands } from "../comments/commands";
import { createDuplicateFrequencyReport } from "../data/duplicate-frequency/commands";
import { replaceMatchingCells } from "../data/search/command";
import { applyAiFormulaResult } from "../formula/external-ai/command";
import { setExternalWorkbookLink } from "../formula/external-links/command";
import { workbookDefinedNameCommands } from "../formula/names/commands";
import { setWorkbookCalculation, setWorkbookCalculationMode, setWorkbookCalculationPrecision } from "../formula/settings/command";
import { recalculate } from "../formula/results/command";
import { WorkbookError } from "../model/error";
import { workbookCheckboxCommands } from "../presentation/checkbox/commands";
import { workbookConditionalCommands } from "../presentation/conditional/commands";
import { setWorksheetDimension } from "../presentation/dimensions/commands";
import { workbookOutlineCommands } from "../presentation/outline/commands";
import { adjustDecimalPlaces } from "../presentation/number-format/command";
import { workbookHyperlinkCommands } from "../presentation/hyperlink/commands";
import { applyTableStyle } from "../presentation/table-style/command";
import { workbookAxisCommands } from "./axis";
import { pasteCells } from "./cell/paste";
import { fillCells } from "./cell/fill";
import { moveCells } from "./cell/move";
import { workbookCellCommands } from "./cells";
import { workbookChartCommands } from "./drawing/chart";
import { workbookDrawingGroupCommands } from "./drawing/group";
import { reorderDrawings } from "./drawing/layers";
import { workbookPictureCommands } from "./drawing/picture";
import { workbookShapeCommands } from "./drawing/shape";
import { workbookDrawingTransferCommands } from "./drawing/transfer";
import { workbookFilterCommands } from "./filters";
import { setCellFormat, setRangeBorders } from "./formats";
import { workbookMergeCommands } from "./merge";
import { reapplyWorksheetSort, sortColumns, sortRows } from "./sort";
import { workbookValidationCommands } from "./validation";
import { setWorkbookBackground, setWorksheetBackground, setWorksheetNamedView, setWorksheetPrintLayout, setWorksheetView } from "./view";
import { workbookDashboardCommands } from "../presentation/dashboard/commands";
import { workbookWorksheetCommands } from "./worksheets";
import type { WorkbookCommand, WorkbookCommandCall, WorkbookCommandContext, WorkbookCommandDescriptor, WorkbookCommandInfo,
  WorkbookCommandScope, WorkbookCommandTarget, WorkbookWholeCommand, WorkbookWholeCommandContext } from "./types";

const exactScopeCommands = new Set<WorkbookCommand>([
  ...Object.values(workbookCleanupCommands), ...Object.values(workbookConditionalCommands), ...Object.values(workbookPivotCommands),
  ...Object.values(workbookPictureCommands), ...Object.values(workbookShapeCommands), ...Object.values(workbookDrawingTransferCommands), reorderDrawings,
  ...Object.values(workbookDrawingGroupCommands),
  ...Object.values(workbookTableAssemblyCommands), ...Object.values(workbookOutlineCommands), createDuplicateFrequencyReport, setWorksheetDimension,
  pasteCells, fillCells, setRangeBorders, applyTableStyle, adjustDecimalPlaces, replaceMatchingCells, ...Object.values(workbookDefinedNameCommands),
  workbookWorksheetCommands.setWorksheetVisibility, workbookWorksheetCommands.setWorksheetTabColor
]);

/**
 * @param extensions - Factories installed by the workbook host.
 * @param ports - Names of the active workbook features.
 * @returns Command catalog and the validated execution entry point.
 */
export function createWorkbookCommands(extensions: Readonly<Record<string, WorkbookCommand>>, ports: ReadonlySet<string>) {
  const commands = new Map<string, { factory: WorkbookCommand; info: WorkbookCommandInfo }>();
  for (const [name, factory] of Object.entries({
    ...workbookCellCommands, applyAiFormulaResult, pasteCells, fillCells, moveCells, replaceMatchingCells, ...workbookDefinedNameCommands, ...workbookCheckboxCommands,
    ...workbookCleanupCommands, ...workbookConditionalCommands, ...workbookTableAssemblyCommands,
    createDuplicateFrequencyReport, setCellFormat, setRangeBorders, adjustDecimalPlaces, applyTableStyle, sortRows, sortColumns, reapplyWorksheetSort, setWorksheetDimension, ...workbookOutlineCommands, ...workbookFilterCommands, ...workbookHyperlinkCommands,
    ...workbookAxisCommands, ...workbookWorksheetCommands, ...workbookDashboardCommands, setWorksheetView, setWorksheetNamedView, setWorksheetPrintLayout, setWorksheetBackground, setWorkbookBackground, ...workbookChartCommands, ...workbookPictureCommands, ...workbookShapeCommands, ...workbookDrawingTransferCommands, reorderDrawings, ...workbookPivotCommands, ...workbookStructuredTableCommands,
    ...workbookDrawingGroupCommands, ...workbookCommentCommands, ...workbookMergeCommands, ...workbookValidationCommands, setExternalWorkbookLink,
    setWorkbookCalculation, setWorkbookCalculationMode, setWorkbookCalculationPrecision, recalculate, ...extensions
  })) {
    const descriptor = getCommandDescription<WorkbookCommandDescriptor>(factory);
    if (!descriptor) throw new WorkbookError("invalid-input", `Command ${name} is missing its description.`);
    if (descriptor.requires?.some(port => !ports.has(port))) continue;
    commands.set(name, {
      factory,
      info: Object.freeze({
        name, description: descriptor.description, params: descriptor.params,
        target: descriptor.target ?? "range", category: descriptor.category, risk: descriptor.risk === "policy" ? "policy" : "write",
        ...(descriptor.readsCalculatedValues && { readsCalculatedValues: true }),
        ...(descriptor.hostOnly && { hostOnly: true })
      })
    });
  }
  return {
    /** @param name - Registered operation. @returns Its native scope at dispatch. */
    targetScope(name: string): WorkbookCommandScope | undefined { return commands.get(name)?.info.target; },
    /** @param name - Registered operation. @returns Whether it consumes results from the preceding calculation. */
    readsCalculatedValues(name: string): boolean { return commands.get(name)?.info.readsCalculatedValues === true; },
    /** @param name - Bound command. @returns Whether its built-in implementation checks the calculated output instead of an initial write rectangle. */
    usesExactScope(name: string): boolean {
      const factory = commands.get(name)?.factory;
      return factory !== undefined && exactScopeCommands.has(factory);
    },
    /** @returns Whether the host retains the native literal cell write. */
    usesNativeCellWrite(): boolean { return commands.get("setCells")?.factory === workbookCellCommands.setCells; },
    /** @returns The active command metadata, detached from the dispatch functions. */
    list(): readonly WorkbookCommandInfo[] {
      return [...commands.values()].map(({ info }) => ({ ...info, params: structuredClone(info.params) }));
    },
    /**
     * @param call - Input request.
     * @param context - Isolated target in the draft.
     * @returns The metadata for the command that ran.
     */
    execute(call: WorkbookCommandCall<WorkbookCommandTarget>, context: WorkbookCommandContext | WorkbookWholeCommandContext): WorkbookCommandInfo {
      const command = commands.get(call.name);
      if (!command) throw new WorkbookError("command-unavailable", `Command ${call.name} is unavailable. Check the workbook command catalog.`);
      if (!Check(command.info.params, call.params)) {
        throw new WorkbookError("invalid-input", `Parameters do not match the schema for ${call.name}. Read the command help for accepted options.`);
      }
      if ("target" in context && command.info.target === "range") {
        command.factory(context, call.params);
      } else if (!("target" in context) && command.info.target === "workbook") {
        (command.factory as WorkbookWholeCommand)(context, call.params);
      } else throw new WorkbookError("invalid-input", `Target scope does not match command ${call.name}.`);
      return command.info;
    }
  };
}

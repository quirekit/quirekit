import { createWorkbookDataColorReader } from "../../data/conditional-colors";
import { WorkbookError } from "../../model/error";
import { workbookLiteralResult } from "../../model/cell";
import type { WorkbookAddress } from "../../model/types";
import { workbookConditionalCellFormula } from "../../presentation/conditional/formulas";
import type { WorkbookConditionalColors, WorkbookConditionalFormat, WorkbookConditionalPreviewMatches } from "../../presentation/conditional/types";
import type { WorkbookAppearance } from "../../presentation/types";
import type { createWorkbookOverlay } from "../overlay";
import type { openWorkbookPublication } from "../publication/runtime";
import type { WorkbookDraftSource } from "../types";
import { draftDataResult } from "./draft-result";

/** @param workbook - Published or privately calculated workbook.
 * @returns Indexed color readers whose range statistics are confined to a revision. */
export function createWorkbookSessionColors(workbook: Awaited<ReturnType<typeof openWorkbookPublication>>) {
  let revision = -1;
  const sheets = new Map<string, ReturnType<typeof createWorkbookDataColorReader>>();
  /** @param sheetId - Current worksheet. @returns Color projection for that revision. */
  return function forSheet(sheetId: string) {
    if (workbook.revision !== revision) {
      sheets.clear();
      revision = workbook.revision;
    }
    const cached = sheets.get(sheetId);
    if (cached) return cached;
    const colors = createWorkbookDataColorReader({
      sheetId, appearance: workbook.appearance(), rules: workbook.conditionalFormats(sheetId), format: workbook.formats.get,
      /** @param address - Physical cell. @returns Its value or calculation result, including a spill. */
      result(address) {
        const input = workbook.store.get(address);
        return input?.kind === "formula" || workbook.formulaSpillAt(address)
          ? workbook.calculation.read(address) : workbookLiteralResult(input);
      },
      formulaMatches: rule => workbook.calculation.conditionalPreviewMatches(sheetId, rule.id),
      formulaThreshold: (rule, formula) => workbook.calculation.conditionalThreshold(sheetId, rule.id, formula)
    });
    sheets.set(sheetId, colors);
    return colors;
  };
}

/** @param colors - Current worksheet colors. @param address - Cell in a formatted range read.
 * @returns Computed highlights when available, independently of authored formatting. */
export function readWorkbookConditionalColors(colors: ReturnType<typeof createWorkbookDataColorReader>,
  address: WorkbookAddress): WorkbookConditionalColors | undefined {
  const found: { fill?: string; font?: string } = {};
  for (const channel of ["fill", "font"] as const) {
    try {
      const value = colors.conditional(address, channel);
      if (value !== undefined) found[channel] = value;
    } catch (error) {
      if (!(error instanceof WorkbookError) || error.code !== "calculation-unavailable") throw error;
    }
  }
  return found.fill || found.font ? found : undefined;
}

/** @param workbook - Workbook at the prepared calculation checkpoint. @param sheetId - Formula rule owner.
 * @param rule - Rule used in the proposed command. @returns Matches if this definition and geometry were already calculated. */
export function readDraftConditionalMatches(workbook: Awaited<ReturnType<typeof openWorkbookPublication>>, sheetId: string,
  rule: WorkbookConditionalFormat): WorkbookConditionalPreviewMatches | undefined {
  const formula = workbookConditionalCellFormula(rule);
  if (formula === undefined) return;
  const previous = workbook.conditionalFormats(sheetId).find(candidate => candidate.id === rule.id);
  if (!previous || workbookConditionalCellFormula(previous) !== formula
    || previous.ranges.length !== rule.ranges.length || rule.ranges.some((after, index) => {
      const before = previous.ranges[index]!;
      return before.sheetId !== after.sheetId || before.startRow !== after.startRow || before.endRow !== after.endRow
        || before.startColumn !== after.startColumn || before.endColumn !== after.endColumn;
    })) return;
  return workbook.calculation.conditionalPreviewMatches(sheetId, rule.id);
}

/** @param workbook - Last calculated checkpoint. @param sheetId - Source worksheet. @param rule - Proposed visual rule.
 * @param formula - Threshold expression. @returns The scalar calculated at the same rule anchor, if available. */
export function readDraftConditionalThreshold(workbook: Awaited<ReturnType<typeof openWorkbookPublication>>, sheetId: string,
  rule: WorkbookConditionalFormat, formula: string): number | null | undefined {
  const previous = workbook.conditionalFormats(sheetId).find(candidate => candidate.id === rule.id)?.ranges[0];
  const anchor = rule.ranges[0]!;
  if (previous?.startRow !== anchor.startRow || previous.startColumn !== anchor.startColumn) return;
  return workbook.calculation.conditionalThreshold(sheetId, rule.id, formula);
}

/** @param overlay - Values and style changes in this draft. @param source - Its last calculated checkpoint.
 * @param sheetId - Worksheet to compare. @param rules - Active rules including draft edits.
 * @param appearance - Styles projected to draft coordinates. @param inputsChanged - Whether that calculation is stale.
 * @returns The same effective color query as the published workbook. */
export function createWorkbookDraftColors(overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource,
  sheetId: string, rules: readonly WorkbookConditionalFormat[], appearance: WorkbookAppearance | undefined, inputsChanged: boolean) {
  return createWorkbookDataColorReader({ sheetId, rules, appearance,
    format: address => overlay.get(address).format,
    result: address => draftDataResult(overlay, source, address, inputsChanged, true),
    formulaMatches: rule => inputsChanged ? undefined : source.conditionalMatches(sheetId, rule),
    formulaThreshold: (rule, formula) => inputsChanged ? undefined : source.conditionalThreshold(sheetId, rule, formula)
  });
}

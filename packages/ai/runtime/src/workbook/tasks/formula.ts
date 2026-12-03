import { formatWorkbookColumn, formatWorkbookRange, workbookRangeContains, type WorkbookCandidate, type WorkbookCellResult,
  type WorkbookCommandInfo, type WorkbookCommitOptions, type WorkbookEdit, type WorkbookRange } from "@quirekit/workbook";
import { Type } from "typebox";
import { QuireDocumentSdkError } from "../../document-sdk/error";
import type { QuireDocumentChange } from "../../document-sdk/types";
import type { QuireAiWorkbookPort } from "../types";
import { boundedText, presentWorkbookInput } from "../view";

const formula = Type.String({ pattern: "^=", minLength: 2, maxLength: 8_192 });
const formulaParameters = Type.Union([
  Type.Object({ formula }, { additionalProperties: false }),
  Type.Object({ cells: Type.Array(Type.Array(Type.Object({ kind: Type.Literal("formula"), formula }, { additionalProperties: false }),
    { minItems: 1 }), { minItems: 1 }) }, { additionalProperties: false })
], { examples: [{ formula: "=SUM(B2:B4)" }] });

/** @param commands - Installed workbook commands. @returns The native formula operations and their constrained parameters. */
export function workbookFormulaTaskCommands(commands: readonly WorkbookCommandInfo[]): readonly WorkbookCommandInfo[] {
  return commands.filter(({ name }) => name === "setCells" || name === "fillFormula").map(command => command.name === "setCells"
    ? { ...command, params: formulaParameters, description: "Propose an Excel formula with = in a single target cell, or a matrix of distinct formulas inside the accepted destination." }
    : command);
}

/** @param workbook - Published inputs and array ownership. @param destination - User-accepted rectangle.
 * @param commands - Checked formula commands. */
export function requireWorkbookFormulaTargets(workbook: QuireAiWorkbookPort, destination: WorkbookRange, commands: WorkbookEdit["commands"]): void {
  for (const { target, name } of commands) {
    if ((name !== "setCells" && name !== "fillFormula") || target === "workbook" || !workbookRangeContains(destination, target)) {
      throw new QuireDocumentSdkError("permission-denied", "Write formulas only inside the accepted destination.");
    }
    if (workbook.mergedRanges?.(target.sheetId, target).length) {
      throw new QuireDocumentSdkError("permission-denied", "Choose formula targets outside merged cells.");
    }
    // A derived cell is owned by its source. Replacing an array source also changes its old output.
    for (let row = target.startRow; row <= target.endRow; row++) {
      for (let column = target.startColumn; column <= target.endColumn; column++) {
        const { spill } = workbook.readCell!({ sheetId: target.sheetId, row, column });
        if (spill && (spill.startRow !== row || spill.startColumn !== column || !workbookRangeContains(destination, spill))) {
          throw new QuireDocumentSdkError("permission-denied", "Choose the array's formula cell and include its existing output in the accepted destination.");
        }
      }
    }
  }
}

/** @param result - Evaluated scalar or formula status. @returns Readable evidence from the native calculation. */
function describeFormulaResult(result: WorkbookCellResult): string {
  if (result.status === "value") {
    const { value } = result;
    if (value === null) return "空白";
    if (typeof value === "string") return JSON.stringify(boundedText(value, 160));
    if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
    return String(value);
  }
  if (result.status === "error") return result.code;
  return result.status === "pending" ? "待计算" : "无法计算";
}

/** @param workbook - Native candidate authority. @param candidate - Exact pending formula edit.
 * @param destination - Accepted write and direct array output. @param options - Review lifetime and live authorization.
 * @returns Human-facing formula text and calculated results kept out of model read responses. */
export function presentWorkbookFormulaResults(workbook: QuireAiWorkbookPort, candidate: WorkbookCandidate, destination: WorkbookRange,
  options: Pick<WorkbookCommitOptions, "signal" | "authorize">): Promise<readonly QuireDocumentChange[]> {
  return workbook.inspectCandidate!(candidate.id, view => {
    // Check all authored targets, including those beyond the bounded review sample.
    for (const range of candidate.ranges) {
      for (let row = range.startRow; row <= range.endRow; row++) {
        for (let column = range.startColumn; column <= range.endColumn; column++) {
          const { input, spill } = view.readCell({ sheetId: range.sheetId, row, column });
          if (input?.kind === "formula" && spill && !workbookRangeContains(destination, spill)) {
            throw new QuireDocumentSdkError("permission-denied", "The formula's array extends beyond the accepted destination. Select the full output and try again.");
          }
        }
      }
    }
    const changes: QuireDocumentChange[] = [];
    for (const { address, before, after } of candidate.sample) {
      if (after?.kind !== "formula") continue;
      const { result, spill } = view.readCell(address);
      const section = `${view.sheetName(address.sheetId)}!${formatWorkbookColumn(address.column)}${address.row + 1}`;
      const text = describeFormulaResult(result) + (spill ? ` · 动态数组 ${formatWorkbookRange(spill)}` : "");
      const formats = [{ label: "计算结果", before: null, after: text, toggle: false }];
      changes.push(before ? { kind: "edited", section, excerpt: after.formula, formats, text: [
        { kind: "removed", text: before.kind === "formula" ? before.formula : presentWorkbookInput(before) },
        { kind: "inserted", text: after.formula }
      ] } : { kind: "inserted", section, excerpt: after.formula, formats });
    }
    if (candidate.changedCells > changes.length) changes.push({ kind: "edited", section: "公式写入",
      excerpt: `共 ${candidate.changedCells} 格，已显示前 ${changes.length} 格`, formats: [] });
    return changes;
  }, options);
}

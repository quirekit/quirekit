import { rebaseWorkbookFormula } from "../../formula/predicate";
import { WorkbookError } from "../../model/error";
import { workbookRangeContains, workbookRangesOverlap } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { mapWorkbookConditionalFormulas, workbookConditionalUsesFormula, workbookConditionalUsesRelativeFormula } from "../../presentation/conditional/formulas";
import { copyWorkbookConditionalFormats, sameWorkbookConditionalFormats } from "../../presentation/conditional/model";
import type { WorkbookConditionalFormat, WorkbookConditionalFormatAction, WorkbookConditionalFormatChange } from "../../presentation/conditional/types";
import { mapWorkbookShiftCoverage } from "../../structure/cell-shift";
import { mapWorkbookCopiedInsertionCoverage } from "../../structure/copy/coverage";
import { mapWorkbookRange } from "../../structure/map";
import { mapWorkbookMovedCoverage, workbookAxisMoveRanges } from "../../structure/move";
import { isWorkbookAxisMove, mapWorkbookPosition, reverseWorkbookPositionEdit } from "../../structure/positions";
import type { WorkbookAxisMove, WorkbookAxisSplice, WorkbookCellShift, WorkbookWorksheetIdentity } from "../../structure/types";
import type { WorkbookDraftSource } from "../types";
import { rewriteWorkbookMovementFormula } from "./axis";
import { transferWorkbookConditionalRule } from "./rules/conditional";
import type { createWorkbookRuleTransfer } from "./rules/formulas";

/**
 * @param source - Published rules, write authorization and structural formula mapper.
 * @param directory - Current worksheet IDs and names.
 * @param writeScopes - Exact regions required by the prepared candidate and its undo.
 * @returns Detached rule editing and structural relocation.
 */
export function createWorkbookConditionalDraft(source: Pick<WorkbookDraftSource, "conditionalFormats" | "authorize"
  | "rewriteAxisReferences" | "rewriteAxisMoveReferences" | "rewriteCellShiftReferences">,
  directory: () => readonly WorkbookWorksheetIdentity[], writeScopes: WorkbookRange[]) {
  const staged = new Map<string, readonly WorkbookConditionalFormat[]>();
  /** @param sheetId - Worksheet owner. @returns Rules including earlier edits in the batch. */
  const read = (sheetId: string) => staged.get(sheetId) ?? source.conditionalFormats(sheetId);

  /** @param sheetId - Owning worksheet. @param rewrite - Transforms or removes one rule in its draft order. */
  function update(sheetId: string, rewrite: (rule: WorkbookConditionalFormat) =>
    WorkbookConditionalFormat | readonly WorkbookConditionalFormat[] | undefined): void {
    const rules = read(sheetId);
    const next = rules.flatMap(rule => rewrite(rule) ?? []);
    if (rules.length === next.length && rules.every((rule, index) => rule === next[index])) return;
    staged.set(sheetId, copyWorkbookConditionalFormats(sheetId, next));
  }

  /** @param edit - Moved worksheet cells. @param coverage - Mapping from old to new formatting regions.
   * @param replace - Whether a destination reference may become invalid during a move. */
  function relocate(edit: WorkbookAxisSplice | WorkbookCellShift | WorkbookAxisMove, coverage: (range: WorkbookRange) => WorkbookRange[],
    replace = false): void {
    const sheets = directory();
    const editedName = sheets.find(sheet => sheet.id === edit.sheetId)!.name;
    const reverse = reverseWorkbookPositionEdit(edit);
    const bands = isWorkbookAxisMove(edit) ? workbookAxisMoveRanges(edit) : undefined;
    for (const { id: sheetId, name: ownerName } of sheets) update(sheetId, rule => {
      const { predicate } = rule;
      const ranges = sheetId === edit.sheetId ? rule.ranges.flatMap(coverage) : rule.ranges;
      const target = ranges[0];
      if (!target) return;
      if (!workbookConditionalUsesFormula(predicate)) return ranges === rule.ranges ? rule : { ...rule, ranges };
      const relative = workbookConditionalUsesRelativeFormula(predicate);
      if (relative && bands && rule.ranges.some(range => bands.some(band => workbookRangesOverlap(band, range)))
        && !rule.ranges.every(range => workbookRangeContains(bands[0], range))) {
        throw new WorkbookError("command-unavailable", "移动会拆开公式条件格式的应用范围，请选择完整范围或调整规则。");
      }
      const next = mapWorkbookConditionalFormulas(predicate, formula => {
        // A per-cell predicate follows the surviving target. A shared threshold keeps its referenced inputs.
        if (relative) {
          const first = rule.ranges[0]!;
          const origin = mapWorkbookPosition({ sheetId, row: target.startRow, column: target.startColumn }, reverse)!;
          formula = rebaseWorkbookFormula(formula, origin.row - first.startRow, origin.column - first.startColumn);
        }
        return rewriteWorkbookMovementFormula(source, edit, formula, ownerName, editedName, replace);
      });
      if (next !== predicate) {
        writeScopes.push(...rule.ranges, ...ranges);
        return { ...rule, ranges, predicate: next };
      }
      return ranges === rule.ranges ? rule : { ...rule, ranges };
    });
  }

  return {
    read,
    /** @param movement - Cut affecting references within rule formulas and shared thresholds. */
    transfer(movement: ReturnType<typeof createWorkbookRuleTransfer>): void {
      for (const { id } of directory()) update(id, rule => transferWorkbookConditionalRule(rule, movement, writeScopes));
    },
    /** @param sheetId - Destination of the copied band. @param rules - New rule definitions in original precedence order. */
    appendCopies(sheetId: string, rules: readonly WorkbookConditionalFormat[]): void {
      if (rules.length) staged.set(sheetId, copyWorkbookConditionalFormats(sheetId, [...read(sheetId), ...rules]));
    },
    /** @param sheetId - Target worksheet. @param action - Proposed rule and placement or removal. */
    edit(sheetId: string, action: WorkbookConditionalFormatAction): void {
      const before = read(sheetId);
      const id = action.kind === "set" ? action.rule.id : action.id;
      const prior = before.findIndex(rule => rule.id === id);
      const after = [...before];
      if (action.kind === "remove") {
        if (prior < 0) throw new WorkbookError("invalid-input", "The conditional format no longer exists.");
        after.splice(prior, 1);
      } else {
        const position = action.position === undefined ? Math.max(prior, 0) : action.position - 1;
        if (position < 0 || position > before.length - (prior >= 0 ? 1 : 0)) {
          throw new WorkbookError("invalid-input", "Choose a priority within the worksheet's conditional format list.");
        }
        if (prior >= 0) after.splice(prior, 1);
        after.splice(position, 0, action.rule);
      }
      const next = copyWorkbookConditionalFormats(sheetId, after);
      if (sameWorkbookConditionalFormats(before, next)) return;
      const scopes = [...(before[prior]?.ranges ?? []), ...(action.kind === "set" ? action.rule.ranges : [])];
      source.authorize(scopes);
      writeScopes.push(...scopes);
      staged.set(sheetId, next);
    },
    /** @param splice - Structural change in worksheet coordinates. */
    relocate(splice: WorkbookAxisSplice): void {
      relocate(splice, range => {
        if (splice.copy) return mapWorkbookCopiedInsertionCoverage(range, splice);
        const moved = mapWorkbookRange(range, splice);
        return moved ? [moved] : [];
      });
    },
    /** @param shift - Regional movement of exact conditional style coverage. */
    shift(shift: WorkbookCellShift): void { relocate(shift, range => mapWorkbookShiftCoverage(range, shift)); },
    /** @param move - Whole-axis change of rule targets. @param replace - Whether replacement was approved. */
    move(move: WorkbookAxisMove, replace: boolean): void { relocate(move, range => mapWorkbookMovedCoverage(range, move), replace); },
    /** @param rewrite - Maps same-workbook sheet or defined-name references within a condition. */
    rewriteFormulas(rewrite: (formula: string, sheetId: string) => string): void {
      for (const { id } of directory()) update(id, rule => {
        const predicate = mapWorkbookConditionalFormulas(rule.predicate, formula => rewrite(formula, id));
        if (predicate === rule.predicate) return rule;
        writeScopes.push(...rule.ranges);
        return { ...rule, predicate };
      });
    },
    /** @param sheetId - Existing owner. @param target - New owner of the copied rules. */
    duplicate(sheetId: string, target: string): void {
      const rules = read(sheetId);
      if (rules.length) staged.set(target, copyWorkbookConditionalFormats(target, rules.map(rule => ({
        ...rule, ranges: rule.ranges.map(range => ({ ...range, sheetId: target }))
      }))));
    },
    /** @param sheetId - Owner of the removed worksheet. */
    remove(sheetId: string): void { if (read(sheetId).length) staged.set(sheetId, []); },
    /** @returns Changed rule lists ready for approval and atomic publication. */
    changes(): readonly WorkbookConditionalFormatChange[] {
      return Object.freeze([...staged].flatMap(([sheetId, after]) => {
        const before = source.conditionalFormats(sheetId);
        return sameWorkbookConditionalFormats(before, after) ? [] : [Object.freeze({ sheetId, before, after })];
      }));
    }
  };
}

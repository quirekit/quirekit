import { WorkbookError } from "../../../model/error";
import { workbookRangesOverlap } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookDefinedName } from "../../../formula/names/types";
import { workbookValidationDefinitionForRange, workbookValidationUsesRelativeFormula } from "../../../data/validation/evaluation/formula";
import { copyWorkbookValidationDefinition } from "../../../data/validation/model";
import { mapWorkbookValidationRangeSource } from "../../../data/validation/reference";
import { maximumWorkbookValidationRules, sameWorkbookValidations } from "../../../data/validation/store";
import type { WorkbookValidationChange, WorkbookValidationDefinition, WorkbookValidationReference, WorkbookValidationRule } from "../../../data/validation/types";
import { mapWorkbookShiftCoverage, mapWorkbookShiftReference } from "../../../structure/cell-shift";
import { mapWorkbookRange } from "../../../structure/map";
import { mapWorkbookMovedCoverage, mapWorkbookMovedReference, WorkbookAxisMoveConfirmationRequired } from "../../../structure/move";
import { isWorkbookAxisMove, mapWorkbookPosition, reverseWorkbookPositionEdit } from "../../../structure/positions";
import type { WorkbookAxisMove, WorkbookAxisSplice, WorkbookCellShift, WorkbookWorksheetFormulaChange, WorkbookWorksheetIdentity } from "../../../structure/types";
import type { WorkbookDraftSource } from "../../types";
import { rewriteWorkbookMovementFormula } from "../axis";
import { prepareWorkbookValidationDefinition, replaceMatchingWorkbookValidationRules } from "./authoring";
import { subtractWorkbookRuleCoverage } from "../rules/coverage";
import type { createWorkbookRuleTransfer } from "../rules/formulas";
import { relocateWorkbookValidationCoverage } from "./coverage";
import { transferWorkbookValidationRule } from "./transfer";

/** @param source - Published rules. @param directory - Sheets present at this point in the draft.
 * @param scopes - Additional rule targets modified by reference and matching-rule edits. @returns Reversible validation editor. */
export function createWorkbookValidationDraft(source: Pick<WorkbookDraftSource, "dataValidations" | "rewriteAxisReferences"
  | "rewriteAxisMoveReferences" | "rewriteCellShiftReferences" | "rewriteWorksheetReferences">,
  directory: () => readonly WorkbookWorksheetIdentity[], scopes: WorkbookRange[]) {
  const staged = new Map<string, readonly WorkbookValidationRule[]>();

  /** @param sheetId - Target worksheet. @returns Its rule set following preceding operations in the batch. */
  const read = (sheetId: string) => staged.get(sheetId) ?? source.dataValidations(sheetId);

  /** @param update - A replacement for one rule, or undefined to keep it as stored. */
  function updateRules(update: (rule: WorkbookValidationRule) => readonly WorkbookValidationRule[] | undefined): void {
    for (const { id } of directory()) {
      const rules = read(id);
      if (!rules.length) continue;
      let changed = false, count = 0;
      const next = rules.flatMap(rule => {
        const replacement = update(rule);
        count += replacement?.length ?? 1;
        if (count > maximumWorkbookValidationRules) throw new WorkbookError("resource-limit", "移动后数据验证区域过多。");
        changed ||= replacement !== undefined;
        return replacement ?? [rule];
      });
      if (changed) staged.set(id, next);
    }
  }

  /** @param edit - Candidate movement. @param coverage - Maps rule targets on that sheet.
   * @param move - Maps absolute source references on that sheet. @param replace - Authorizes lost references during a move. */
  function relocateReferences(edit: WorkbookAxisSplice | WorkbookCellShift | WorkbookAxisMove, coverage: (rule: WorkbookValidationRule) => WorkbookRange[],
    move: (range: WorkbookRange) => WorkbookRange | null, replace = false): void {
    const { sheetId } = edit;
    const sheetNames = new Map(directory().map(sheet => [sheet.id, sheet.name]));
    const reverse = reverseWorkbookPositionEdit(edit);
    const editedName = sheetNames.get(sheetId)!;
    /** @param definition - Rule already expressed at its surviving origin. @param owner - Worksheet owning the rule.
     * @returns The mapped list rule when the source belongs to the edited sheet. */
    function relocateList(definition: WorkbookValidationDefinition, owner: string): WorkbookValidationDefinition {
      if (definition.type !== "list" || definition.source.kind !== "range" || (definition.source.sheetId ?? owner) !== sheetId) return definition;
      const next = mapWorkbookValidationRangeSource(definition.source, owner, move);
      if (next.kind === "broken" && isWorkbookAxisMove(edit) && !replace) {
        throw new WorkbookAxisMoveConfirmationRequired("移动会使指向目标的下拉来源失效。请确认后再移动。");
      }
      return next === definition.source ? definition : { ...definition, source: next };
    }
    updateRules(rule => {
      const { range } = rule;
      const targets = range.sheetId === sheetId ? coverage(rule) : [range];
      if (!targets.length) return [];
      if (workbookValidationUsesRelativeFormula(rule.definition)) {
        let referencesChanged = false;
        const shifted = targets.map(target => {
          const origin = mapWorkbookPosition({ sheetId: target.sheetId, row: target.startRow, column: target.startColumn }, reverse)!;
          const before = workbookValidationDefinitionForRange(rule, { startRow: origin.row, startColumn: origin.column });
          let next = relocateList(before, range.sheetId);
          if (before.type === "custom") {
            const { formula } = before;
            const rewritten = rewriteWorkbookMovementFormula(source, edit, formula, sheetNames.get(range.sheetId)!, editedName, replace);
            if (rewritten !== formula) next = { ...before, formula: rewritten };
          }
          referencesChanged ||= next !== before;
          return { range: target, definition: next };
        });
        if (referencesChanged) scopes.push(range, ...targets);
        return range.sheetId === sheetId || referencesChanged ? shifted : undefined;
      }
      const definition = relocateList(rule.definition, range.sheetId);
      if (definition !== rule.definition) {
        scopes.push(range);
        for (const target of targets) if (target !== range) scopes.push(target);
      }
      if (range.sheetId === sheetId || definition !== rule.definition) return targets.map(range => ({ range, definition }));
    });
  }

  return {
    read,
    /** @param movement - References in a cut, keeping validation targets at their original positions. */
    transfer(movement: ReturnType<typeof createWorkbookRuleTransfer>): void {
      updateRules(rule => transferWorkbookValidationRule(rule, movement, scopes));
    },
    /** @param sheetId - Destination after opening the gap. @param rules - Copied rules wholly within the gap. */
    appendCopies(sheetId: string, rules: readonly WorkbookValidationRule[]): void {
      if (rules.length) staged.set(sheetId, [...read(sheetId), ...rules]);
    },
    /** @param target - Range to replace. @param definition - New rule, or null to remove validation.
     * @param names - Defined names at this point in the draft. @param applyToMatching - Match the rule at the target cell. */
    set(target: WorkbookRange, definition: WorkbookValidationDefinition | null, names: readonly WorkbookDefinedName[], applyToMatching = false): void {
      const { sheetId } = target;
      const next = prepareWorkbookValidationDefinition(definition, sheetId, names, directory);
      const previous = read(sheetId);
      if (applyToMatching) {
        staged.set(sheetId, replaceMatchingWorkbookValidationRules(previous, target, next, scopes));
        return;
      }
      let covered = false;
      const rules = previous.flatMap(rule => {
        if (!workbookRangesOverlap(rule.range, target)) return [rule];
        const old = rule.range;
        if (next && old.startRow <= target.startRow && old.endRow >= target.endRow
          && old.startColumn <= target.startColumn && old.endColumn >= target.endColumn
          && JSON.stringify(workbookValidationDefinitionForRange(rule, target)) === JSON.stringify(next)) {
          covered = true;
          return [rule];
        }
        return subtractWorkbookRuleCoverage(old, target).map(range => ({ range, definition: workbookValidationDefinitionForRange(rule, range) }));
      });
      if (next && !covered) rules.push({ range: target, definition: next });
      staged.set(sheetId, rules);
    },
    /** @param splice - Candidate axis change, including sources on the edited sheet. */
    relocate(splice: WorkbookAxisSplice): void {
      relocateReferences(splice, rule => relocateWorkbookValidationCoverage(rule, splice), range => mapWorkbookRange(range, splice));
    },
    /** @param shift - Regional movement of validation scopes and A1 list sources. */
    shift(shift: WorkbookCellShift): void {
      relocateReferences(shift, rule => mapWorkbookShiftCoverage(rule.range, shift), range => mapWorkbookShiftReference(range, shift));
    },
    /** @param move - Whole-axis movement. @param replace - Whether destinations and references may be replaced. */
    move(move: WorkbookAxisMove, replace: boolean): void {
      relocateReferences(move, rule => mapWorkbookMovedCoverage(rule.range, move), range => mapWorkbookMovedReference(range, move), replace);
    },
    /** @param rewrite - Maps a custom rule expression in its existing worksheet scope. */
    rewriteFormulas(rewrite: (formula: string, sheetId: string) => string): void {
      updateRules(({ range, definition }) => {
        if (definition.type !== "custom") return;
        const formula = rewrite(definition.formula, range.sheetId);
        if (formula === definition.formula) return;
        scopes.push(range);
        return [{ range, definition: { ...definition, formula } }];
      });
    },
    /** @param replace - Scope-aware renamer for a list source. @param rewrite - Scope-aware renamer for formula references. */
    renameNames(replace: (source: Extract<WorkbookValidationReference, { kind: "name" }>, owner: string) => string | undefined,
      rewrite: (formula: string, owner: string) => string): void {
      updateRules(({ range, definition }) => {
        if (definition.type === "custom") {
          const formula = rewrite(definition.formula, range.sheetId);
          if (formula !== definition.formula) return [{ range, definition: { ...definition, formula } }];
          return;
        }
        if (definition.type !== "list" || definition.source.kind !== "name") return;
        const name = replace(definition.source, range.sheetId);
        if (name !== undefined) return [{ range, definition: { ...definition, source: { ...definition.source, name } } }];
      });
    },
    /** @param change - Rename or deletion of a worksheet explicitly named by a predicate. */
    rewriteWorksheets(change: Exclude<WorkbookWorksheetFormulaChange, { kind: "order" }>): void {
      updateRules(({ range, definition }) => {
        if (definition.type !== "custom") return;
        const formula = source.rewriteWorksheetReferences(definition.formula, change);
        if (formula === definition.formula) return;
        scopes.push(range);
        return [{ range, definition: { ...definition, formula } }];
      });
    },
    /** @param sheetId - Original worksheet. @param copyId - New worksheet owner. */
    duplicate(sheetId: string, copyId: string): void {
      const rules = read(sheetId);
      if (rules.length) staged.set(copyId, rules.map(rule => ({ ...rule, range: { ...rule.range, sheetId: copyId } })));
    },
    /** @param sheetId - Worksheet removed in this batch. */
    remove(sheetId: string): void {
      if (read(sheetId).length) staged.set(sheetId, []);
      updateRules(({ range, definition }) => {
        if (definition.type !== "list") return;
        const { source } = definition;
        if ((source.kind === "range" && source.sheetId === sheetId) || (source.kind === "name" && source.scopeSheetId === sheetId)) {
          scopes.push(range);
          return [{ range, definition: { ...definition, source: { kind: "broken" } } }];
        }
      });
    },
    /** @returns Confirmable changes in canonical worksheet order. */
    changes(): readonly WorkbookValidationChange[] {
      return Object.freeze([...staged].flatMap(([sheetId, rules]) => {
        const before = source.dataValidations(sheetId);
        const after = Object.freeze(rules.map(rule => Object.freeze({ range: Object.freeze(rule.range),
          definition: copyWorkbookValidationDefinition(rule.definition, sheetId) }))
          .sort((a, b) => a.range.startRow - b.range.startRow || a.range.startColumn - b.range.startColumn));
        return sameWorkbookValidations(before, after) ? [] : [Object.freeze({ sheetId, before, after })];
      }));
    }
  };
}

import { rebaseWorkbookFormula } from "../../../formula/predicate";
import { WorkbookError } from "../../../model/error";
import { formatWorkbookColumn } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookCellMoveFormulaEdit } from "../../../structure/types";
import type { WorkbookDraftSource } from "../../types";
import { subtractWorkbookRuleCoverage, workbookMovedRuleCoverage } from "./coverage";

/** @param origin - First cell evaluated by the rule. @param from - Source rectangle of the cut.
 * @returns Fully relative reference denoting the cell being checked, which stays at its input position. */
function ruleInput(origin: WorkbookRange, from: WorkbookRange): string | undefined {
  if (origin.sheetId === from.sheetId) return formatWorkbookColumn(origin.startColumn) + (origin.startRow + 1);
}

/** @param from - Physical source of the cut. @param to - Equal-sized destination.
 * @param sheetName - Staged sheet name lookup. @param source - Native formula relocation port.
 * @returns Reference projection for rules whose application areas remain stationary. */
export function createWorkbookRuleTransfer(from: WorkbookRange, to: WorkbookRange, sheetName: (sheetId: string) => string,
  source: Pick<WorkbookDraftSource, "rewriteCellMoveReferences">) {
  const fromName = sheetName(from.sheetId), toName = sheetName(to.sheetId);

  /** @param formula - Rule expression. @param sheetId - Stationary rule owner.
   * @param includeReference - Decisions for references resolved on the source sheet. @returns Expression after the cut. */
  function rewrite(formula: string, sheetId: string, includeReference?: WorkbookCellMoveFormulaEdit["includeReference"]): string {
    const ownerName = sheetName(sheetId);
    return source.rewriteCellMoveReferences({ formula, ownerName, nextOwnerName: ownerName, fromName, toName, from, to, includeReference });
  }

  /** @param formula - Predicate authored at the first cell. @param ranges - Rule application areas in precedence order.
   * @param limit - Maximum independent rules allowed on the sheet. @returns Rebased pieces when any inputs moved. */
  function project(formula: string, ranges: readonly WorkbookRange[], limit: number) {
    const origin = ranges[0]!;
    const input = ruleInput(origin, from);
    let pieces = [...ranges], split = false;
    // A reference outside the cut at the first cell may point into it farther down the rule.
    const rewritten = rewrite(formula, origin.sheetId, (first, second) => {
      if (!second && first.toUpperCase() === input) return false;
      let hit = false, miss = false;
      const next: WorkbookRange[] = [];
      for (const part of pieces) {
        const affected = workbookMovedRuleCoverage(part, origin, from, first, second);
        hit ||= !!affected;
        miss ||= affected !== part;
        next.push(affected ?? part);
        if (affected && affected !== part) next.push(...subtractWorkbookRuleCoverage(part, affected));
        if (next.length > limit) throw new WorkbookError("resource-limit", "剪切会产生过多独立规则，请缩小范围。");
      }
      if (hit && miss) {
        pieces = next;
        split = true;
      }
      return true;
    });
    if (!split) return rewritten === formula ? undefined : [{ ranges, formula: rewritten }];

    // Each piece has a uniform set of moved references. Rebase before projecting so no reference moves twice.
    return pieces.sort((a, b) => a.startRow - b.startRow || a.startColumn - b.startColumn).map(part => {
      const rebased = rebaseWorkbookFormula(formula, part.startRow - origin.startRow, part.startColumn - origin.startColumn);
      const self = ruleInput(part, from);
      return { ranges: [part], formula: rewrite(rebased, part.sheetId, (first, second) => !!second || first.toUpperCase() !== self) };
    });
  }

  return { from, to, rewrite, project };
}

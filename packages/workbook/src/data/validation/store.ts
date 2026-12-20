import { WorkbookError } from "../../model/error";
import { indexWorkbookRanges } from "../../model/range-index";
import { validateWorkbookRange } from "../../model/range";
import type { WorkbookAddress, WorkbookRange, WorkbookPresentationMetadata, WorkbookSnapshot } from "../../model/types";
import { copyWorkbookValidationDefinition } from "./model";
import type { WorkbookValidationChange, WorkbookValidationRule } from "./types";

/** Per-sheet limit on independently authored validation rectangles. */
export const maximumWorkbookValidationRules = 4096;
const empty: readonly WorkbookValidationRule[] = Object.freeze([]);

/** @param before - Previous worksheet rules. @param after - Updated worksheet rules. @returns Whether their canonical definitions agree. */
export function sameWorkbookValidations(before?: readonly WorkbookValidationRule[], after?: readonly WorkbookValidationRule[]): boolean {
  return before === after || JSON.stringify(before ?? empty) === JSON.stringify(after ?? empty);
}

/** @param sheetId - Owner of rule geometry. @param source - Canonical or imported rules. @returns Detached rules and bounded lookup. */
function indexRules(sheetId: string, source: readonly WorkbookValidationRule[]) {
  if (source.length > maximumWorkbookValidationRules) {
    throw new WorkbookError("resource-limit", `A worksheet can store up to ${maximumWorkbookValidationRules} validation areas.`);
  }
  const rules = Object.freeze(source.map(({ range, definition }) => {
    validateWorkbookRange(range);
    if (range.sheetId !== sheetId) throw new WorkbookError("invalid-input", "A validation range must belong to its worksheet.");
    return Object.freeze({ range: Object.freeze({ ...range }), definition: copyWorkbookValidationDefinition(definition, sheetId) });
  }).sort((a, b) => a.range.startRow - b.range.startRow || a.range.startColumn - b.range.startColumn));
  const scan = indexWorkbookRanges(rules, rule => rule.range);
  if (rules.some(rule => scan(rule.range, other => other !== rule))) {
    throw new WorkbookError("invalid-input", "Data validation rules cannot overlap.");
  }
  return { rules, scan };
}

/** @param sheetId - Rule owner. @param rules - Parsed rule set. @returns Canonical native validation definitions. */
export function copyWorkbookValidations(sheetId: string, rules: readonly WorkbookValidationRule[]): readonly WorkbookValidationRule[] {
  return rules.length ? indexRules(sheetId, rules).rules : empty;
}

/** @param snapshot - Initially authored settings. @returns Immutable rule queries and atomic publication. */
export function createWorkbookValidationStore(snapshot: WorkbookSnapshot) {
  const sheets = new Map<string, ReturnType<typeof indexRules>>();
  for (const sheet of snapshot.sheets) {
    if (sheet.validations?.length) sheets.set(sheet.id, indexRules(sheet.id, sheet.validations));
  }

  /** @param address - Committed or staged cell location. @param staged - Immutable changed worksheet indexes.
   * @returns One rule or null at the cell. */
  function at({ sheetId, row, column }: WorkbookAddress, staged?: ReadonlyMap<string, ReturnType<typeof indexRules>>) {
    let found: WorkbookValidationRule | null = null;
    const index = staged?.get(sheetId) ?? sheets.get(sheetId);
    index?.scan({ sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column }, rule => {
      found = rule;
      return true;
    });
    return found as WorkbookValidationRule | null;
  }

  return {
    at,
    /** @returns Whether any worksheet requires checking incoming inputs. */
    hasRules(): boolean { return sheets.size > 0; },
    /** @param sheetId - Rule owner. @param target - Optional query bounds. @returns Committed worksheet rules. */
    list(sheetId: string, target?: WorkbookRange): readonly WorkbookValidationRule[] {
      const index = sheets.get(sheetId);
      if (!target) return index?.rules ?? empty;
      const items: WorkbookValidationRule[] = [];
      index?.scan(target, rule => { items.push(rule); return false; });
      return Object.freeze(items);
    },
    /** @param changes - Reversible updates. @returns Rule lookup and install for the staged revision. */
    stage(changes: readonly WorkbookValidationChange[]) {
      const staged = new Map(changes.map(({ sheetId, after }) => [sheetId, indexRules(sheetId, after)]));
      return {
        /** @param address - Proposed cell. @returns The final rule. */
        at: (address: WorkbookAddress) => at(address, staged),
        /** Installs only indexes whose construction has already succeeded. */
        publish() {
          for (const [sheetId, index] of staged) {
            if (index.rules.length) sheets.set(sheetId, index);
            else sheets.delete(sheetId);
          }
        }
      };
    },
    /** @param snapshot - Existing workbook data. @returns Checkpoint with the committed rule definitions. */
    checkpoint<Checkpoint extends WorkbookPresentationMetadata>(snapshot: Checkpoint): Checkpoint {
      if (!sheets.size) return snapshot;
      return { ...snapshot, sheets: snapshot.sheets.map(sheet => {
        const validations = sheets.get(sheet.id)?.rules;
        return validations?.length ? { ...sheet, validations } : sheet;
      }) };
    }
  };
}

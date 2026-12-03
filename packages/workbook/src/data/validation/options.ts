import { WorkbookError } from "../../model/error";
import { workbookRangeSize, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookAddress, WorkbookRange, WorkbookValue } from "../../model/types";
import { workbookListLabel, workbookListValueKey } from "./list";
import { rebaseWorkbookValidationRangeSource } from "./reference";
import type { WorkbookValidationReader, WorkbookValidationRule, WorkbookValidationSource } from "./types";

/** @param source - List configured at the rule origin. @param origin - Origin of the rule.
 * @param address - Active or edited cell. @returns The same source projected to the cell. */
function sourceAt(source: WorkbookValidationSource, origin: WorkbookRange, address: WorkbookAddress): WorkbookValidationSource {
  return source.kind === "range" ? rebaseWorkbookValidationRangeSource(source, address.row - origin.startRow, address.column - origin.startColumn) : source;
}

/** @param source - Source projected to the actual cell. @param owner - Worksheet owning the rule.
 * @param reader - Calculation revision supplying the options. @param requireReady - Whether pending results are allowed.
 * @returns The current referenced values' coordinates when the shape is admissible. */
function referencedRange(source: WorkbookValidationSource, owner: string, reader: WorkbookValidationReader,
  requireReady: boolean): WorkbookRange | undefined {
  return source.kind === "range" || source.kind === "name" ? reader.range(source, owner, requireReady) : undefined;
}

/** @param source - Projected list at the edited cell. @param multiple - Whether choices are combined as labels. @param range - Resolved option cells.
 * @param reader - Value reader from the same revision. @param requireReady - Require completed option calculations.
 * @returns Typed options in source order. */
function readOptions(source: WorkbookValidationSource, multiple: boolean | undefined, range: WorkbookRange | undefined,
  reader: WorkbookValidationReader, requireReady: boolean): readonly WorkbookValue[] {
  const values = new Map<WorkbookValue, WorkbookValue>();
  /** @param value - Source value, with empty and nonrepresentable labels omitted. */
  function add(value: WorkbookValue | null): void {
    if (value === null || value === "") return;
    const label = multiple ? workbookListLabel(value) : undefined;
    if (label !== undefined && /[,\r\n]/u.test(label)) return;
    const key = workbookListValueKey(label ?? value);
    if (!values.has(key)) values.set(key, value);
  }
  if (source.kind === "options") source.values.forEach(add);
  if (range) {
    const { sheetId, startRow, endRow, startColumn, endColumn } = range;
    for (let row = startRow; row <= endRow; row++) {
      for (let column = startColumn; column <= endColumn; column++) {
        const result = reader.result({ sheetId, row, column });
        if (result.status === "value") add(result.value);
        else if (requireReady && result.status !== "error") {
          throw new WorkbookError("calculation-unavailable", "Calculate the dropdown source before validating this edit.");
        }
      }
    }
  }
  return Object.freeze([...values.values()]);
}

/** @param rule - Applicable rule. @param address - Cell whose options are requested. @param reader - Published calculation.
 * @returns Typed options for a list, if present. */
export function readWorkbookValidationOptions(rule: WorkbookValidationRule, address: WorkbookAddress,
  reader: WorkbookValidationReader): readonly WorkbookValue[] | undefined {
  const { definition } = rule;
  if (definition.type !== "list") return;
  const source = sourceAt(definition.source, rule.range, address);
  return readOptions(source, definition.multiple, referencedRange(source, address.sheetId, reader, false), reader, false);
}

/** @param reader - Final candidate calculation. @returns Cached matching values, resolved independently per relative source. */
export function createWorkbookValidationOptionLookup(reader: WorkbookValidationReader) {
  const shared = new Map<string, ReadonlySet<WorkbookValue>>();
  const fixed = new Map<WorkbookValidationRule, ReadonlySet<WorkbookValue>>();
  let relativeReads = 0;
  /** @param rule - Applicable validation. @param address - Candidate cell.
   * @returns Comparison keys for the effective options, if the rule is a list. */
  return (rule: WorkbookValidationRule, address: WorkbookAddress): ReadonlySet<WorkbookValue> | undefined => {
    const { definition } = rule;
    if (definition.type !== "list") return;
    const available = fixed.get(rule);
    if (available) return available;
    const { multiple } = definition;
    const relative = definition.source.kind === "range" && definition.source.relative === true;
    const source = sourceAt(definition.source, rule.range, address);
    const owner = source.kind === "range" ? source.sheetId ?? address.sheetId
      : source.kind === "name" ? source.scopeSheetId ?? address.sheetId : undefined;
    const key = JSON.stringify([owner, source, multiple]);
    let options = shared.get(key);
    if (!options) {
      const range = referencedRange(source, address.sheetId, reader, true);
      // A relative rule can visit a different large range for every edited cell. Bound work before reading each new source.
      if (relative && range) {
        relativeReads += workbookRangeSize(range);
        if (relativeReads > workbookTransactionCellLimit) {
          throw new WorkbookError("resource-limit", "The relative dropdown sources are too large to validate together. Edit a smaller range.");
        }
      }
      options = new Set(readOptions(source, multiple, range, reader, true).map(value => workbookListValueKey(multiple ? workbookListLabel(value) : value)));
      shared.set(key, options);
    }
    if (!relative) fixed.set(rule, options);
    return options;
  };
}

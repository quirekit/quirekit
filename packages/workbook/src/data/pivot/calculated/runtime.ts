import { WorkbookError } from "../../../model/error";
import { evaluateWorkbookPivotFunction } from "./functions";
import type { WorkbookPivotValue } from "../types";
import { workbookPivotFieldNames } from "./names";
import { evaluateWorkbookPivotBinary, evaluateWorkbookPivotUnary, workbookPivotFinite, workbookPivotNumber } from "./operations";
import { parseWorkbookPivotFormula } from "./parse";
import type { WorkbookPivotCalculatedField, WorkbookPivotExpression, WorkbookPivotScalar } from "./types";

/** @param node - Bounded formula expression. @param read - Scalar field lookup within the current intersection.
 * @returns A scalar suitable for a subsequent formula operation. */
function evaluate(node: WorkbookPivotExpression, read: (field: number) => WorkbookPivotScalar): WorkbookPivotScalar {
  switch (node.kind) {
    case "constant": return node.value;
    case "field": return read(node.index);
    case "unary": return evaluateWorkbookPivotUnary(node.operator, evaluate(node.operand, read));
    case "binary": return evaluateWorkbookPivotBinary(node.operator, evaluate(node.left, read), evaluate(node.right, read));
    case "call": return evaluateWorkbookPivotFunction(node.name, node.args.length, index => evaluate(node.args[index]!, read));
  }
}

/** @param source - Captured source field names. @param fields - Normalized calculated definitions.
 * @param measures - Offsets of the values actually placed in the report.
 * @returns A calculator that needs only the referenced source sums. */
export function prepareWorkbookPivotCalculator(source: readonly string[],
  fields: readonly WorkbookPivotCalculatedField[] | undefined, measures: readonly number[]) {
  const names = workbookPivotFieldNames(source, fields);
  const symbols = new Map(names.map((name, index) => [name.toUpperCase(), index]));
  const formulas = (fields ?? []).map(({ name, formula }) => {
    try { return parseWorkbookPivotFormula(formula, symbols); }
    catch (error) {
      if (!(error instanceof WorkbookError)) throw error;
      throw new WorkbookError(error.code, "计算字段「" + name + "」" + error.message, { cause: error });
    }
  });
  const visiting = new Set<number>(), visited = new Set<number>(), ordered: number[] = [];
  // Validate the complete graph, including currently unplaced fields. Only formula
  // dependencies needed by the visible measures will consume per-intersection sums.
  /** @param index - Calculated field's offset after the last raw column. */
  function visit(index: number): void {
    if (visiting.has(index)) throw new WorkbookError("invalid-input", "计算字段「" + fields![index]!.name + "」存在循环引用。");
    if (visited.has(index)) return;
    visiting.add(index);
    for (const field of formulas[index]!.references) if (field >= source.length) visit(field - source.length);
    visiting.delete(index);
    visited.add(index);
    ordered.push(index);
  }
  formulas.forEach((_, index) => visit(index));

  const needed = new Set(measures.filter(field => field >= source.length));
  for (const index of [...ordered].reverse()) {
    if (needed.has(index + source.length)) for (const field of formulas[index]!.references) needed.add(field);
  }
  const inputs = [...needed].filter(field => field < source.length);
  const inputSlots = new Map(inputs.map((field, index) => [field, index]));
  const selected = ordered.filter(index => needed.has(index + source.length));
  const cost = selected.reduce((total, index) => total + formulas[index]!.cost, 0);
  return {
    inputs, cost,
    /** @param sums - Totals indexed by inputs. @returns Scalar results indexed by the calculated field order. */
    calculate(sums?: Float64Array) {
      const results: ReturnType<typeof workbookPivotNumber>[] = [];
      /** @param field - Resolved field offset. @returns Earlier result or one sum from this intersection. */
      function read(field: number): WorkbookPivotScalar {
        return field < source.length ? workbookPivotFinite(sums?.[inputSlots.get(field)!] ?? 0) : results[field - source.length]!;
      }
      for (const index of selected) results[index] = workbookPivotNumber(evaluate(formulas[index]!.expression, read));
      return results;
    }
  };
}

/** @param record - Raw source record. @param inputs - Referenced source fields. @param sums - One group or intersection's operand totals. */
export function addWorkbookPivotSourceSums(record: readonly WorkbookPivotValue[], inputs: readonly number[], sums: Float64Array): void {
  for (let slot = 0; slot < inputs.length; slot++) {
    const value = record[inputs[slot]!]!;
    if (typeof value === "number") sums[slot] = sums[slot]! + value;
  }
}

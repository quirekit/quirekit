import type { WorkbookErrorCell } from "../../../model/types";

/** Named formula over the totals for one PivotTable intersection. */
export interface WorkbookPivotCalculatedField {
  /** Unique native cache field name. */
  readonly name: string;
  /** Formula using source and calculated field names as operands. */
  readonly formula: string;
}

/** A computed summary before applying the measure's relative display. */
export type WorkbookPivotNumericResult = number | WorkbookErrorCell | null;

/** Formula intermediate before coercing the result to a stored number or error. */
export type WorkbookPivotScalar = number | boolean | string | WorkbookErrorCell;

/** Side-effect-free expression with resolved cache field offsets. */
export type WorkbookPivotExpression =
  | { readonly kind: "constant"; readonly value: WorkbookPivotScalar }
  | { readonly kind: "field"; readonly index: number }
  | { readonly kind: "unary"; readonly operator: string; readonly operand: WorkbookPivotExpression }
  | { readonly kind: "binary"; readonly operator: string; readonly left: WorkbookPivotExpression; readonly right: WorkbookPivotExpression }
  | { readonly kind: "call"; readonly name: string; readonly args: readonly WorkbookPivotExpression[] };

/** Parsed expression and its distinct field references. */
export interface WorkbookPivotCompiledFormula {
  /** Expression to evaluate with each intersection's sums. */
  readonly expression: WorkbookPivotExpression;
  /** Offsets in original plus calculated field order. */
  readonly references: readonly number[];
  /** Count of input tokens used to bound total calculation work. */
  readonly cost: number;
}

import type { MathColumnAlign, MathExpression, MathMarker, MathMatrix, MathSequence } from "@quirekit/math";
import type { EncodeContext } from "./context";
import { delimiterProperties } from "./structures";
import { matrixFences } from "./tables";
import type { OmmlElement, OmmlNode } from "../types";
import { element, properties, property, run } from "../xml/build";

/** Environments Word writes as equation arrays, with whether alignment points are kept. */
const equationArrays: Readonly<Record<string, boolean>> = {
  aligned: true, alignedat: true, split: true, align: true, "align*": true, gathered: false, gather: false, "gather*": false, substack: false
};

/** Alignment point between two cells of an equation-array row. */
const alignmentPoint: MathExpression = { kind: "symbol", value: "&", source: { start: 0, end: 0 } };

/**
 * Encodes matrix-like environments.
 * @param matrix - Environment.
 * @param context - Encoding context.
 * @returns OMML nodes.
 */
export function encodeMatrix(matrix: MathMatrix, context: EncodeContext): OmmlNode[] {
  if (matrix.environment === "equation" || matrix.environment === "equation*") {
    return matrix.rows.flatMap(row => row.flatMap(cell => context.encodeSequence(cell, context)));
  }
  const aligned = equationArrays[matrix.environment];
  if (aligned !== undefined) {
    const rows = matrix.rows.map(row => equationRow(joinCells(row, aligned), context));
    // Word pushes numbers to the margin only when the array spreads over the line; `alignedat` keeps its columns together.
    const spread = aligned && matrix.environment !== "alignedat" || rows.some(row => row.numbered);
    return [element("m:eqArr", [
      properties("m:eqArrPr", baseline(matrix), spread ? property("m:maxDist", "1") : undefined), ...rows.map(row => row.element)
    ])];
  }
  if (matrix.environment === "smallmatrix") context.losses.add("small-matrix");
  if (matrix.columnLines?.some(Boolean) === true || (matrix.rowLines?.length ?? 0) > 0) context.losses.add("array-rules");
  const table = element("m:m", [properties("m:mPr", baseline(matrix), columns(matrix)), ...rows(matrix, context)]);
  const fence = matrixFences[matrix.environment];
  return [fence === undefined ? table : element("m:d", [delimiterProperties(fence[0], fence[1]), element("m:e", [table])])];
}

/**
 * Writes which row sits on the baseline.
 * @param matrix - Environment.
 * @returns `m:baseJc`, or undefined for a centered environment.
 */
function baseline(matrix: MathMatrix): OmmlElement | undefined {
  return matrix.baseline === undefined ? undefined : property("m:baseJc", matrix.baseline === "top" ? "top" : "bot");
}

/**
 * Encodes one equation-array row; Word reads `&` as an alignment point and `#` as the start of the number.
 * @param children - Row content.
 * @param context - Encoding context.
 * @returns `m:e` element and whether the row has a number.
 */
function equationRow(children: readonly MathExpression[], context: EncodeContext): { readonly element: OmmlElement; readonly numbered: boolean } {
  const tag = children.find(isNumber);
  const content: OmmlNode[] = [];
  let part: MathExpression[] = [];
  const flush = (): void => {
    content.push(...context.encodeChildren(part, { ...context, row: true }));
    part = [];
  };
  for (const child of children) {
    if (child === alignmentPoint) { flush(); content.push(run("&", context.style)); }
    else if (!isNumber(child)) part.push(child);
  }
  flush();
  if (tag !== undefined) content.push(run("#", context.style), ...numberContent(tag, context));
  return { element: element("m:e", content), numbered: tag !== undefined };
}

/**
 * Finds `\tag` and `\tag*`.
 * @param expression - Row child.
 * @returns Whether it is an equation number.
 */
function isNumber(expression: MathExpression): expression is MathMarker {
  return expression.kind === "marker" && (expression.command === "tag" || expression.command === "tag*");
}

/**
 * Writes the number of an equation as Word builds it after `#`.
 * @param tag - Number marker.
 * @param context - Encoding context.
 * @returns Parentheses around the number for `\tag`, plain text for `\tag*`.
 */
function numberContent(tag: MathMarker, context: EncodeContext): OmmlNode[] {
  const text = tag.text ?? "";
  const content = text === "" ? [] : [run(text, context.style)];
  return tag.command === "tag*" ? content : [element("m:d", [delimiterProperties("(", ")"), element("m:e", content)])];
}

/**
 * Encodes the whole formula; a number outside an environment makes it a one-row equation array.
 * @param root - Formula content.
 * @param context - Encoding context.
 * @returns OMML nodes.
 */
export function encodeNumbered(root: MathSequence, context: EncodeContext): OmmlNode[] {
  const only = root.children.length === 1 ? root.children[0]! : undefined;
  const children = only?.kind === "matrix" && only.environment.startsWith("equation") ? only.rows.flatMap(row => row.flatMap(cell => cell.children)) : root.children;
  if (!children.some(isNumber)) return context.encodeSequence(root, context);
  return [element("m:eqArr", [properties("m:eqArrPr", property("m:maxDist", "1")), equationRow(children, context).element])];
}

/**
 * Concatenates the cells of one row.
 * @param row - Cells.
 * @param aligned - Whether to keep `&` between cells.
 * @returns Row expressions.
 */
function joinCells(row: readonly MathSequence[], aligned: boolean): MathExpression[] {
  return row.flatMap((cell, index) => [
    ...(index > 0 && aligned ? [alignmentPoint] : []),
    ...cell.children
  ]);
}

/**
 * Builds column groups; consecutive columns with one alignment share an `m:mc`.
 * @param matrix - Environment.
 * @returns `m:mcs`.
 */
function columns(matrix: MathMatrix): OmmlElement {
  const count = Math.max(...matrix.rows.map(row => row.length));
  // Word's own LaTeX input centers `cases`; the columns are written left as the environment draws them.
  const fallback: MathColumnAlign = matrix.environment === "cases" ? "left" : "center";
  const aligns: MathColumnAlign[] = Array.from({ length: count }, (_, index) => matrix.columns?.[index] ?? fallback);
  const groups: { align: MathColumnAlign; count: number }[] = [];
  for (const align of aligns) {
    const last = groups.at(-1);
    if (last?.align === align) last.count++; else groups.push({ align, count: 1 });
  }
  return element("m:mcs", groups.map(group => element("m:mc", [element("m:mcPr", [property("m:count", String(group.count)), property("m:mcJc", group.align)])])));
}

/**
 * Builds rows, padding short rows to the widest one as Word requires.
 * @param matrix - Environment.
 * @param context - Encoding context.
 * @returns `m:mr` elements.
 */
function rows(matrix: MathMatrix, context: EncodeContext): OmmlElement[] {
  const count = Math.max(...matrix.rows.map(row => row.length));
  return matrix.rows.map(row => element("m:mr", Array.from({ length: count }, (_, index) => element("m:e", context.encodeSequence(row[index], context)))));
}

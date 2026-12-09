import { propertyValue } from "../defaults";
import type { OmmlElement } from "../types";
import type { DecodeContext } from "./context";
import { OmmlDecodeError } from "./error";
import { child, childrenOf, elementsOf, properties, tagOf } from "./nodes";

/** `m:mcJc` → array column letters. */
const columnLetters: Readonly<Record<string, string>> = { left: "l", center: "c", right: "r" };

/**
 * Decodes a matrix as the given environment; non-centered columns become an `array`.
 * @param node - `m:m`.
 * @param environment - Environment implied by the surrounding delimiter.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeMatrix(node: OmmlElement, environment: string, ctx: DecodeContext): string {
  if ((properties(node, "m:mPr", ["m:mcs", "m:baseJc"], "矩阵").get("m:baseJc") ?? "center") !== "center") {
    throw new OmmlDecodeError("不支持非居中的矩阵基线对齐");
  }
  const groups = elementsOf(child(child(node, "m:mPr") ?? {}, "m:mcs") ?? {});
  const aligns: string[] = [];
  for (const item of groups) {
    const values = properties(item, "m:mcPr", ["m:count", "m:mcJc"], "矩阵列");
    const letter = columnLetters[values.get("m:mcJc") ?? "center"];
    if (letter === undefined) throw new OmmlDecodeError("不支持该矩阵列对齐");
    aligns.push(...Array.from({ length: Number(values.get("m:count") ?? "1") }, () => letter));
  }
  const rows = elementsOf(node).filter(item => tagOf(item) === "m:mr")
    .map(row => elementsOf(row).map(cell => ctx.slot(cell)).join(" & ")).join(" \\\\ ");
  const centered = aligns.every(letter => letter === "c");
  if (!centered && environment !== "matrix") throw new OmmlDecodeError("不支持带括号且非居中对齐的矩阵");
  if (!centered) return `\\begin{array}{${aligns.join("")}}${rows}\\end{array}`;
  return `\\begin{${environment}}${rows}\\end{${environment}}`;
}

/**
 * Counts top-level math-mode `&` alignment markers inside one equation-array row.
 * Normal-text (`m:nor`) runs treat `&` as literal text and are skipped.
 * @param row - `m:e` row element.
 * @returns Number of alignment markers in the row.
 */
function countRowAlignments(row: OmmlElement): number {
  let count = 0;
  for (const item of elementsOf(row)) {
    if (tagOf(item) !== "m:r") continue;
    const style = child(item, "m:rPr");
    const nor = style === undefined ? undefined : child(style, "m:nor");
    if (nor !== undefined && propertyValue("m:nor", nor) === "1") continue;
    for (const part of elementsOf(item)) {
      if (tagOf(part) !== "m:t" && tagOf(part) !== "w:t") continue;
      for (const text of childrenOf(part)) {
        for (const ch of String((text as { "#text"?: unknown })["#text"] ?? "")) if (ch === "&") count++;
      }
    }
  }
  return count;
}

/**
 * Decodes an equation array: with alignment points as `aligned`, otherwise `gathered`.
 * Word's Equation Tools omits `m:maxDist` on single-column aligned arrays (such as piecewise functions),
 * while Word's LaTeX input writes `m:maxDist="1"`; multi-column arrays without `m:maxDist` stay read-only
 * so column distribution is not altered on round-trip.
 * @param node - `m:eqArr`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeEquationArray(node: OmmlElement, ctx: DecodeContext): string {
  const hasMaxDist = properties(node, "m:eqArrPr", ["m:maxDist"], "方程组").get("m:maxDist") === "1";
  const rowNodes = elementsOf(node).filter(item => tagOf(item) === "m:e");
  const maxAlignments = rowNodes.reduce((max, row) => Math.max(max, countRowAlignments(row)), 0);
  if (!hasMaxDist && maxAlignments > 1) throw new OmmlDecodeError("不支持未启用分布对齐的多列方程组");
  const aligned = hasMaxDist || maxAlignments === 1;
  const rows = rowNodes.map(row => ctx.slot(row, { alignment: aligned }));
  const environment = aligned ? "aligned" : "gathered";
  return `\\begin{${environment}}${rows.join(" \\\\ ")}\\end{${environment}}`;
}

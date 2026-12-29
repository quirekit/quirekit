import type { OmmlElement } from "../types";
import type { OmmlToken } from "../tokens/types";
import { joinTokens, visibleTokens } from "../tokens/tokenize";
import type { DecodeContext } from "./context";
import { child, childrenOf, properties, slotsOf, tagOf, valueOf } from "./nodes";

/** `m:mcJc` → array column letters. */
const columnLetters: Readonly<Record<string, string>> = { left: "l", right: "r" };

/** `m:baseJc` → environment option. */
const baselineOptions: Readonly<Record<string, string>> = { top: "[t]", bot: "[b]", bottom: "[b]" };

/**
 * Joins rows so that LaTeX reads each of them back.
 * @param rows - Row sources.
 * @returns Environment body.
 */
export function joinRows(rows: readonly string[]): string {
  // A final empty row would be ignored, and a leading bracket would be read as an option.
  return rows.map((row, index) => (index > 0 && index === rows.length - 1 && row.trim() === "") || /^\s*\[/u.test(row) ? `{}${row}` : row).join(" \\\\ ");
}

/**
 * Counts the columns of a matrix.
 * @param node - `m:m`.
 * @returns Cells of the widest row.
 */
export function matrixWidth(node: OmmlElement): number {
  return Math.max(1, ...slotsOf(node, "m:mr").map(row => slotsOf(row, "m:e").length));
}

/**
 * Reads column alignment as `array` letters.
 * @param node - `m:m`.
 * @returns One letter per column.
 */
function columnAlignment(node: OmmlElement): string {
  const groups = child(child(node, "m:mPr"), "m:mcs");
  const letters = (groups === undefined ? [] : slotsOf(groups, "m:mc")).map((item) => {
    const values = properties(item, "m:mcPr");
    const count = Math.min(64, Math.max(1, Number.parseInt(values.get("m:count") ?? "1", 10) || 1));
    return (columnLetters[values.get("m:mcJc") ?? ""] ?? "c").repeat(count);
  }).join("");
  const width = matrixWidth(node);
  return letters.slice(0, width).padEnd(width, "c");
}

/**
 * Checks whether a matrix fits an environment that fixes its columns and baseline.
 * `cases` holds at most two left-aligned columns, the other environments center theirs.
 * @param node - `m:m`.
 * @param environment - Environment to check.
 * @returns Whether the environment draws the matrix as Word does; otherwise it needs an `array`.
 */
export function fitsEnvironment(node: OmmlElement, environment: string): boolean {
  const columns = columnAlignment(node);
  return (environment === "cases" ? /^l{1,2}$/u : /^c+$/u).test(columns)
    && baselineOptions[properties(node, "m:mPr").get("m:baseJc") ?? ""] === undefined;
}

/**
 * Decodes a matrix as the given environment; other columns or baselines become an `array`.
 * @param node - `m:m`.
 * @param environment - Environment implied by the surrounding delimiter.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeMatrix(node: OmmlElement, environment: string, ctx: DecodeContext): string {
  const width = matrixWidth(node);
  const body = joinRows(slotsOf(node, "m:mr").map((row) => {
    const cells = slotsOf(row, "m:e").map(cell => ctx.slot(cell));
    return [...cells, ...Array.from({ length: width - cells.length }, () => "")].join(" & ");
  }));
  if (fitsEnvironment(node, environment)) return `\\begin{${environment}}${body}\\end{${environment}}`;
  return `\\begin{array}${baselineOptions[properties(node, "m:mPr").get("m:baseJc") ?? ""] ?? ""}{${columnAlignment(node)}}${body}\\end{array}`;
}

/** One equation-array row. */
export interface EquationRow {
  /** Row source, with its number written as `\tag`. */
  readonly latex: string;
  /** Alignment points before the number. */
  readonly alignments: number;
  /** Number text as written in Word, with ASCII parentheses. */
  readonly number?: string;
}

/**
 * Reads the text of content written after `#`.
 * @param tokens - Number tokens.
 * @returns Plain text; full-width parentheses read as ordinary ones.
 */
export function numberText(tokens: readonly OmmlToken[]): string {
  const text = (node: OmmlElement): string => {
    const tag = tagOf(node)!;
    if (tag === "m:t" || tag === "w:t") return childrenOf(node).map(item => String((item as { "#text"?: unknown })["#text"] ?? "")).join("");
    const inner = childrenOf(node).filter(item => tagOf(item) !== undefined).map(item => text(item as OmmlElement)).join("");
    if (tag !== "m:d") return inner;
    const pair = child(node, "m:dPr");
    return `${valueOf(child(pair, "m:begChr")) ?? "("}${inner}${valueOf(child(pair, "m:endChr")) ?? ")"}`;
  };
  return visibleTokens(tokens).map(token => token.text ?? (token.node === undefined ? "" : text(token.node))).join("")
    .replaceAll("（", "(").replaceAll("）", ")").replace(/\s+/gu, " ").trim();
}

/**
 * Splits a row into its formula and its number.
 * @param tokens - Row tokens in alignment scope.
 * @returns Tokens before `#`, and the tokens from `#` on when the row has a number.
 */
export function splitNumber(tokens: readonly OmmlToken[]): { readonly formula: readonly OmmlToken[]; readonly number?: readonly OmmlToken[] } {
  const index = tokens.findIndex(token => token.latex === "#" && token.font === "");
  return index < 0 ? { formula: tokens } : { formula: tokens.slice(0, index), number: tokens.slice(index) };
}

/**
 * Decodes one equation-array row.
 * @param row - `m:e` element.
 * @param ctx - Slot decoders.
 * @returns Source and row facts.
 */
export function equationRow(row: OmmlElement, ctx: DecodeContext): EquationRow {
  const { formula, number } = splitNumber(ctx.tokens(row, { alignment: true }));
  const alignments = formula.filter(token => token.latex === "&" && token.font === "").length;
  const latex = joinTokens(formula);
  if (number === undefined) return { latex, alignments };
  const text = numberText(number.slice(1));
  const escaped = [...text].map(character => ({ "{": "\\{", "}": "\\}", "#": "\\#", "$": "\\$", "%": "\\%", "&": "\\&", "_": "\\_",
    "\\": "\\textbackslash{}", "^": "\\textasciicircum{}", "~": "\\textasciitilde{}" } as Record<string, string>)[character] ?? character).join("");
  const plain = /^\(([^()]*)\)$/u.exec(escaped)?.[1];
  return { latex: `${latex}${plain === undefined ? `\\tag*{${escaped}}` : `\\tag{${plain}}`}`, alignments, number: text };
}

/**
 * Decodes an equation array: `aligned` with alignment points, `alignedat` when Word keeps the columns together, otherwise `gathered`.
 * Word's Equation Tools omits `m:maxDist` on single-column aligned arrays (such as piecewise functions),
 * while Word's LaTeX input writes `m:maxDist="1"`.
 * @param node - `m:eqArr`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeEquationArray(node: OmmlElement, ctx: DecodeContext): string {
  const values = properties(node, "m:eqArrPr");
  const rows = slotsOf(node, "m:e").map(row => equationRow(row, ctx));
  const alignments = Math.max(0, ...rows.map(row => row.alignments));
  const spread = values.get("m:maxDist") === "1";
  const environment = spread || alignments === 1 ? "aligned" : alignments > 1 ? "alignedat" : "gathered";
  const pairs = environment === "alignedat" ? `{${Math.ceil((alignments + 1) / 2)}}` : "";
  return `\\begin{${environment}}${baselineOptions[values.get("m:baseJc") ?? ""] ?? ""}${pairs}${joinRows(rows.map(row => row.latex))}\\end{${environment}}`;
}

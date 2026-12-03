import { WorkbookError } from "../model/error";
import { validateWorkbookRange, workbookTransactionCellLimit } from "../model/range";
import type { WorkbookAddress, WorkbookRange } from "../model/types";
import { sourceWorkbookStyleId } from "../presentation/format";
import type { WorkbookAppearance, WorkbookCellAppearance, WorkbookCellFormat } from "../presentation/types";
import type { WorkbookFilterColorChoice, WorkbookFilterColorSource } from "./types";

/** Maximum number of distinct colors in a column palette or condition. */
export const maximumWorkbookFilterColors = 10_000;

/** @param value - Color supplied by a document, filter or UI. @returns Whether it is opaque sRGB. */
export function isWorkbookFilterColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/iu.test(value);
}

/** @param format - Effective nonconditional cell formatting. @param source - Requested color layer.
 * @returns Comparable sRGB color. An unfilled cell has no RGB background. */
export function workbookFilterPaint(format: WorkbookCellAppearance | undefined, source: WorkbookFilterColorSource): string | undefined {
  const color = source === "fill" ? format?.background : format?.color ?? "#000000";
  return isWorkbookFilterColor(color) ? color.toUpperCase() : undefined;
}

/** @param appearance - Positioned source styles. @param address - Cell being compared.
 * @param format - Authored overrides at that position. @param source - Requested color layer.
 * @returns Comparable RGB, null for no fill or undefined for unrepresented paint. */
export function workbookDataPaint(appearance: WorkbookAppearance | undefined, address: WorkbookAddress, format: WorkbookCellFormat | null,
  source: WorkbookFilterColorSource): string | null | undefined {
  // The table's decorative styles stay at their positions. Data comparisons use cell and inherited worksheet styles.
  const id = sourceWorkbookStyleId(appearance, address);
  const basis = appearance?.styles[id] ?? appearance?.normal;
  if (source === "fill" && format?.background === undefined && appearance?.unresolvedFillStyles?.has(id)) return undefined;
  const override = source === "fill" ? format?.background : format?.color;
  const inherited = source === "fill" ? basis?.background : basis?.color;
  const color = override === undefined ? inherited : override;
  if (color == null) return source === "fill" ? null : "#000000";
  return isWorkbookFilterColor(color) ? color.toUpperCase() : undefined;
}

/** @param range - Exact data positions in one key column or row. @param source - Cell paint being compared.
 * @param paint - Comparable paint, omitting excluded records. @param axis - Axis of the records being sampled.
 * @returns Distinct colors and counts. */
export function readWorkbookColorChoices(range: WorkbookRange, source: WorkbookFilterColorSource,
  paint: (index: number) => string | null | undefined, axis: "row" | "column" = "row"): readonly WorkbookFilterColorChoice[] {
  validateWorkbookRange(range);
  const across = axis === "column";
  const single = across ? range.startRow === range.endRow : range.startColumn === range.endColumn;
  if (!single || source !== "fill" && source !== "font") {
    throw new WorkbookError("invalid-input", across ? "选择一行数据，并指定填充色或字体色。" : "选择一列数据，并指定填充色或字体色。");
  }
  const first = across ? range.startColumn : range.startRow, last = across ? range.endColumn : range.endRow;
  if (last - first + 1 > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "取样范围过大，请缩小范围。");
  }
  const samples = new Map<string | null, number>();
  for (let index = first; index <= last; index++) {
    const color = paint(index);
    if (color !== undefined) samples.set(color, (samples.get(color) ?? 0) + 1);
    if (samples.size > maximumWorkbookFilterColors) throw new WorkbookError("resource-limit", "所选范围超过 10,000 种颜色，请缩小范围。");
  }
  return [...samples].sort(([a], [b]) => (a ?? "").localeCompare(b ?? "")).map(([color, count]) => ({ color, count }));
}

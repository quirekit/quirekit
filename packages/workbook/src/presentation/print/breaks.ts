import { WorkbookError } from "../../model/error";
import { formatWorkbookColumn, parseWorkbookColumn } from "../../model/range";
import { workbookAxisLength } from "../../structure/map";

/** Maximum manual breaks on either worksheet axis. */
export const maximumWorkbookPrintBreaks = 1026;

/** @param position - Zero-based index of the next page's first cell. @param axis - Worksheet axis.
 * @returns Row number or column letters for display and commands. */
export function formatWorkbookPrintBreak(position: number, axis: "row" | "column"): string {
  return axis === "row" ? String(position + 1) : formatWorkbookColumn(position);
}

/** @param reference - Row number or column letters of the next page's first cell. @param axis - Worksheet axis.
 * @returns The interior zero-based page boundary. */
export function parseWorkbookPrintBreak(reference: string, axis: "row" | "column"): number {
  const ref = reference.trim();
  const position = axis === "row" ? (/^[1-9]\d{0,6}$/u.test(ref) ? Number(ref) - 1 : NaN)
    : (/^[A-Z]{1,3}$/iu.test(ref) ? parseWorkbookColumn(ref) : NaN);
  return copyWorkbookPrintBreaks([position], axis)![0]!;
}

/** @param values - Candidate break positions. @param axis - Worksheet axis.
 * @returns Unique sorted positions, or undefined for an empty list. */
export function copyWorkbookPrintBreaks(values: readonly number[] | undefined, axis: "row" | "column"): readonly number[] | undefined {
  if (values === undefined) return;
  const length = workbookAxisLength(axis);
  if (!Array.isArray(values) || values.length > maximumWorkbookPrintBreaks ||
    values.some(value => !Number.isInteger(value) || value < 1 || value >= length)) {
    throw new WorkbookError("invalid-input", axis === "row"
      ? "每个分页符须位于第 2 行或之后，最多可设 1026 个。"
      : "每个分页符须位于 B 列或之后，最多可设 1026 个。");
  }
  if (values.length) return Object.freeze([...new Set(values)].sort((a, b) => a - b));
}

/** @param left - Earlier boundaries. @param right - Later boundaries. @returns Whether the same pages are requested. */
export function sameWorkbookPrintBreaks(left?: readonly number[], right?: readonly number[]): boolean {
  return (left?.length ?? 0) === (right?.length ?? 0) && (left ?? []).every((position, index) => position === right?.[index]);
}

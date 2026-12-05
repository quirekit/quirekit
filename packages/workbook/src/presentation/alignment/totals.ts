import type { WorkbookCellAppearance, WorkbookCellFormat, WorkbookSelectionAlignment } from "../types";
import { workbookCellIndentLevel } from "./indent";
import type { AlignmentTotals } from "./types";

const horizontalCodes = ["general", "left", "center", "right", "justify", "distributed", "centerContinuous", "fill"] as const;
const verticalCodes = ["bottom", "top", "center", "justify", "distributed"] as const;

/** @param basis - Inherited style. @param override - Explicit cell formatting.
 * @returns Effective alignment, using the same defaults as the grid. */
export function cellAlignment(basis?: WorkbookCellAppearance, override?: WorkbookCellFormat) {
  const horizontal = override?.horizontal !== undefined ? override.horizontal : basis?.horizontal;
  const indent = horizontal === null ? 0 : workbookCellIndentLevel({ horizontal, indent: override?.indent ?? basis?.indent });
  return {
    horizontal: horizontal ?? (indent ? "left" : "general"),
    vertical: override?.vertical ?? basis?.vertical ?? "bottom",
    indent
  } as const;
}

/** @param basis - Inherited style. @param override - Explicit cell formatting.
 * @returns The two independent contributions of a cell to a range. */
export function alignmentTotals(basis?: WorkbookCellAppearance, override?: WorkbookCellFormat): AlignmentTotals {
  const { horizontal, vertical, indent } = cellAlignment(basis, override);
  const h = horizontalCodes.indexOf(horizontal);
  const v = verticalCodes.indexOf(vertical);
  return [h, h * h, v, v * v, indent, indent * indent];
}

/** @param into - Mutable running totals. @param from - Contribution of one position or already aggregated group.
 * @param copies - Multiplicity, or a negative weight to remove inherited contributions. */
export function addAlignmentTotals(into: AlignmentTotals, from: AlignmentTotals, copies = 1): void {
  into[0] += from[0] * copies;
  into[1] += from[1] * copies;
  into[2] += from[2] * copies;
  into[3] += from[3] * copies;
  into[4] += from[4] * copies;
  into[5] += from[5] * copies;
}

/** @param values - Contributions in address order. @returns A prefix sum starting with zero. */
export function alignmentPrefix(values: readonly AlignmentTotals[]): readonly AlignmentTotals[] {
  const prefixes: AlignmentTotals[] = [[0, 0, 0, 0, 0, 0]];
  for (const value of values) {
    const next: AlignmentTotals = [...prefixes[prefixes.length - 1]!];
    addAlignmentTotals(next, value);
    prefixes.push(next);
  }
  return prefixes;
}

/** @param sum - Total of the alignment codes. @param squares - Total of their squares.
 * @param count - Number of included positions. @returns The common code if every position agrees. */
function commonCode(sum: number, squares: number, count: number): number | undefined {
  const mean = sum / count;
  // Test for zero variance using exact integers even for full worksheets. Squaring the sum could exceed 2^53.
  return Number.isInteger(mean) && squares === mean * mean * count ? mean : undefined;
}

/** @param totals - Range contributions. @param count - Number of included cells.
 * @returns Each direction's common alignment, or mixed when there is no single mode. */
export function commonAlignment(totals: AlignmentTotals, count: number): WorkbookSelectionAlignment {
  const horizontal = commonCode(totals[0], totals[1], count);
  const vertical = commonCode(totals[2], totals[3], count);
  return {
    horizontal: horizontal === undefined ? "mixed" : horizontalCodes[horizontal]!,
    vertical: vertical === undefined ? "mixed" : verticalCodes[vertical]!,
    indent: commonCode(totals[4], totals[5], count) ?? "mixed"
  };
}

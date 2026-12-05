import type { WorkbookCellAppearance, WorkbookCellFormat } from "../types";

/** Largest indentation level supported by an editable workbook style. */
export const workbookIndentLimit = 250;

/** @param alignment - Authored horizontal alignment. @returns Whether a native cell can be indented in that mode. */
export function supportsWorkbookIndent(alignment: WorkbookCellFormat["horizontal"]): boolean {
  return alignment === "left" || alignment === "right" || alignment === "distributed";
}

/** @param style - Resolved display style. @returns Its visible indentation level, including legacy implicit left indentation. */
export function workbookCellIndentLevel(style: Pick<WorkbookCellAppearance, "horizontal" | "indent">): number {
  return style.horizontal === undefined || supportsWorkbookIndent(style.horizontal) ? style.indent ?? 0 : 0;
}

/** @param style - Resolved alignment and indentation level. @param unit - Width of three Normal-font spaces in CSS pixels.
 * @returns The extra physical padding around cell text. */
export function workbookCellIndentEdges(style: WorkbookCellAppearance, unit: number): { left: number; right: number } {
  const inset = workbookCellIndentLevel(style) * unit;
  return {
    left: style.horizontal === "right" ? 0 : inset,
    right: style.horizontal === "right" || style.horizontal === "distributed" ? inset : 0
  };
}

/** @param patch - Requested style edit. @param previous - Direct format at this point in the draft.
 * @param basis - Inherited native style at the destination. @returns A patch with self-consistent alignment and indentation. */
export function workbookIndentPatch(patch: WorkbookCellFormat, previous: WorkbookCellFormat | null,
  basis: WorkbookCellAppearance | undefined): WorkbookCellFormat {
  const original = previous?.indent ?? basis?.indent ?? 0;
  if (patch.horizontal && !supportsWorkbookIndent(patch.horizontal) || patch.horizontal === null && !patch.indent) {
    return original || patch.indent ? { ...patch, indent: 0 } : patch;
  }
  if (patch.indent) {
    const horizontal = patch.horizontal !== undefined ? patch.horizontal
      : previous?.horizontal !== undefined ? previous.horizontal : basis?.horizontal;
    return supportsWorkbookIndent(horizontal) ? patch : { ...patch, horizontal: "left" };
  }
  return patch;
}

import type { WorkbookCellAppearance } from "../types";

/** @param mode - Effective cell alignment. @returns Whether line positions depend on the cell's spare height. */
export function distributesWorkbookLines(mode: WorkbookCellAppearance["vertical"]): boolean {
  return mode === "justify" || mode === "distributed";
}

/** @param mode - Effective cell alignment. @param count - Laid-out lines, including explicit blank lines.
 * @param spare - Height remaining after line boxes and cell padding. @returns The vertical displacement of the first line and each following gap. */
export function workbookVerticalLineSpacing(mode: WorkbookCellAppearance["vertical"], count: number, spare: number) {
  const room = Math.max(0, spare);
  return {
    before: count === 1 && mode === "distributed" ? room / 2 : 0,
    between: count > 1 && distributesWorkbookLines(mode) ? room / (count - 1) : 0
  };
}

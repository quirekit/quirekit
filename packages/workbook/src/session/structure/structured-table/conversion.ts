import type { WorkbookRange } from "../../../model/types";
import { patchWorkbookCellFormat, resolveWorkbookCellFormat, sourceWorkbookStyleId, workbookBorderSides } from "../../../presentation/format";
import { sourceWorkbookCellAppearance } from "../../../presentation/table/styles/source";
import type { WorkbookAppearance, WorkbookBorderSide, WorkbookCellAppearance, WorkbookCellBorder, WorkbookCellFormat } from "../../../presentation/types";
import type { createWorkbookOverlay } from "../../overlay";

/** @param plain - Effective style after dropping table decoration. @param decorated - Effective style before dropping the table.
 * @returns Just the visible changes needed to keep the same drawing. */
function workbookTableFormatDifference(plain: WorkbookCellAppearance, decorated: WorkbookCellAppearance): WorkbookCellFormat | undefined {
  const { borders, ...fields } = decorated;
  const values = Object.fromEntries<WorkbookCellFormat[keyof WorkbookCellFormat]>(Object.entries(fields)
    .filter(([key, value]) => value !== plain[key as keyof typeof fields]));
  for (const key of ["color", "background", "horizontal"] as const) {
    if (plain[key] !== undefined && fields[key] === undefined) values[key] = null;
  }
  const edges: Partial<Record<WorkbookBorderSide, WorkbookCellBorder | null>> = {};
  for (const side of workbookBorderSides) {
    const prior = plain.borders?.[side], after = borders?.[side];
    if (prior?.color !== after?.color || prior?.stroke !== after?.stroke) edges[side] = after ?? null;
  }
  if (Object.keys(edges).length) values.borders = edges;
  return Object.keys(values).length ? values : undefined;
}

/** @param appearance - Source styles and table decoration at this command's coordinates.
 * @param range - Complete table rectangle including any blank styled cells. @param overlay - Cell state before conversion. */
export function preserveWorkbookTableFormats(appearance: WorkbookAppearance, range: WorkbookRange,
  overlay: ReturnType<typeof createWorkbookOverlay>): void {
  const { sheetId, startRow, endRow, startColumn, endColumn } = range;
  // Resolve the same style before and after removing the table. Keep direct cell, row and column overrides.
  for (let row = startRow; row <= endRow; row++) for (let column = startColumn; column <= endColumn; column++) {
    const address = { sheetId, row, column };
    const cell = overlay.get(address);
    const index = sourceWorkbookStyleId(appearance, address);
    const plain = resolveWorkbookCellFormat(appearance.styles[index] ?? appearance.normal, cell.format);
    const decorated = resolveWorkbookCellFormat(sourceWorkbookCellAppearance(appearance, address), cell.format);
    const delta = workbookTableFormatDifference(plain, decorated);
    if (delta) overlay.set({ ...cell, format: patchWorkbookCellFormat(cell.format, delta) });
  }
}

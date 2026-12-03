import { workbookColumns, workbookOutlineHidden, workbookOutlineSpanAt, type WorkbookAxisOutline,
  type WorkbookSheetAppearance, type WorkbookWorksheetDimensions } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { child, children, readIndex } from "../../opc/xml";
import { writeXlsxColumnDimensions } from "../dimensions/columns";
import { xlsxOutlineMarker } from "./native";
import type { XlsxColumnLayoutSpan } from "./types";

/** @param appearance - Imported column geometry at the final coordinates. @param dimensions - Authoritative overrides.
 * @returns A compact mask of manually hidden columns. */
export function xlsxManuallyHiddenColumns(appearance: WorkbookSheetAppearance | undefined, dimensions: WorkbookWorksheetDimensions | undefined): Uint8Array {
  const flags = new Uint8Array(workbookColumns);
  for (const { first, last, hidden } of appearance?.columns ?? []) flags.fill(hidden ? 1 : 0, first, last + 1);
  for (const { first, last, hidden } of dimensions?.columns ?? []) if (hidden !== undefined) flags.fill(hidden ? 1 : 0, first, last + 1);
  return flags;
}

/** @param root - Worksheet with retained width and style records. @param outline - Committed column grouping.
 * @param manual - Manually hidden positions, excluding folds. */
export function writeXlsxOutlineColumns(root: Element, outline: WorkbookAxisOutline | undefined, manual: Uint8Array): void {
  const changed = new Uint8Array(workbookColumns);
  const cols = child(root, "cols");
  for (const node of cols ? children(cols, "col") : []) {
    if (!node.hasAttribute("outlineLevel") && !node.hasAttribute("collapsed")) continue;
    const min = readIndex(node, "min"), max = readIndex(node, "max");
    if (min && max) changed.fill(1, min - 1, max);
  }
  for (const { first, last } of outline?.levels ?? []) changed.fill(1, first, last + 1);
  const markers = new Set(outline?.collapsed.map(group => xlsxOutlineMarker("column", outline.summaryBefore, group)));
  for (const marker of markers) changed[marker] = 1;

  // Merge identical column settings before splitting the producer's width and style ranges.
  const patches: XlsxColumnLayoutSpan[] = [];
  const folded = workbookOutlineHidden(outline);
  for (const [column, flagged] of changed.entries()) {
    if (!flagged) continue;
    const outlineLevel = workbookOutlineSpanAt(outline?.levels ?? [], column)?.level ?? 0;
    const collapsed = markers.has(column);
    const hidden = !!manual[column] || !!workbookOutlineSpanAt(folded, column);
    const previous = patches.at(-1);
    if (previous?.last === column - 1 && previous.outlineLevel === outlineLevel && previous.collapsed === collapsed && previous.hidden === hidden) {
      patches[patches.length - 1] = { ...previous, last: column };
    } else patches.push({ first: column, last: column, outlineLevel, collapsed, hidden });
  }
  writeXlsxColumnDimensions(root, patches);
}

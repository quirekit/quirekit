import { appendWorkbookOutlineLevel, maximumWorkbookOutlineDepth, workbookAxisLength, workbookColumns,
  workbookOutlineSpanAt, workbookOutlineTopology, workbookRows, type WorkbookDimensionAxis, type WorkbookOutlineLevel } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { child, children, isTrue, readIndex } from "../../opc/xml";
import { indexRows } from "../positions";
import type { XlsxNativeOutlineAxis } from "./types";

/** @param axis - Worksheet dimension.
 * @returns Attribute storing summary placement. */
export function xlsxSummaryAttribute(axis: WorkbookDimensionAxis): "summaryBelow" | "summaryRight" {
  return axis === "row" ? "summaryBelow" : "summaryRight";
}

/** @param axis - Worksheet dimension. @param summaryBefore - Whether the summary precedes details.
 * @param group - Group at one level. @returns Native marker position, clamped at worksheet edges. */
export function xlsxOutlineMarker(axis: WorkbookDimensionAxis, summaryBefore: boolean,
  { first, last }: Pick<WorkbookOutlineLevel, "first" | "last">): number {
  return summaryBefore ? Math.max(0, first - 1) : Math.min(workbookAxisLength(axis) - 1, last + 1);
}

/** @param node - Native row or column element. @returns Supported detail depth. */
function nativeDepth(node: Element): number {
  if (!node.hasAttribute("outlineLevel")) return 0;
  const depth = readIndex(node, "outlineLevel");
  if (depth === undefined || depth > maximumWorkbookOutlineDepth) throw new Error("Invalid SpreadsheetML outline level.");
  return depth;
}

/** @param root - Native worksheet. @param axis - Axis to read. @returns Native outline flags, if defined. */
export function readXlsxNativeOutline(root: Element, axis: WorkbookDimensionAxis): XlsxNativeOutlineAxis | undefined {
  const attribute = xlsxSummaryAttribute(axis);
  const outlinePr = child(child(root, "sheetPr") ?? root, "outlinePr");
  const summaryBefore = ["0", "false"].includes(outlinePr?.getAttribute(attribute) ?? "");
  const levels: WorkbookOutlineLevel[] = [], hidden: WorkbookOutlineLevel[] = [];
  const markers = new Set<number>();
  if (axis === "row") {
    const data = child(root, "sheetData");
    if (data && children(data, "row").some(row => row.hasAttribute("outlineLevel") || isTrue(row.getAttribute("collapsed")))) {
      for (const [row, node] of [...indexRows(data)].sort(([a], [b]) => a - b)) {
        if (!Number.isSafeInteger(row) || row < 0 || row >= workbookRows) throw new Error("Invalid SpreadsheetML outline row.");
        appendWorkbookOutlineLevel(levels, { first: row, last: row, level: nativeDepth(node) });
        if (isTrue(node.getAttribute("hidden"))) appendWorkbookOutlineLevel(hidden, { first: row, last: row, level: 1 });
        if (isTrue(node.getAttribute("collapsed"))) markers.add(row);
      }
    }
  } else {
    const records = children(child(root, "cols") ?? root, "col");
    if (records.some(col => col.hasAttribute("outlineLevel") || isTrue(col.getAttribute("collapsed")))) {
      const attributes = new Uint8Array(workbookColumns);
      for (const node of records) {
        const min = readIndex(node, "min"), max = readIndex(node, "max");
        if (!min || !max || max < min || max > workbookColumns) throw new Error("Invalid SpreadsheetML outline columns.");
        const flags = (isTrue(node.getAttribute("hidden")) ? 8 : 0) | (isTrue(node.getAttribute("collapsed")) ? 16 : 0);
        attributes.fill(nativeDepth(node) | flags, min - 1, max);
      }
      for (const [column, flags] of attributes.entries()) {
        appendWorkbookOutlineLevel(levels, { first: column, last: column, level: flags & 7 });
        if (flags & 8) appendWorkbookOutlineLevel(hidden, { first: column, last: column, level: 1 });
        if (flags & 16) markers.add(column);
      }
    }
  }
  if (!levels.length && !markers.size && !outlinePr?.hasAttribute(attribute)) return;
  return { summaryBefore, levels, hidden, markers };
}

/** @param axis - Worksheet dimension. @param source - Native outline data.
 * @returns Groups consistent with both the marker and their hidden details, in order of depth. */
export function xlsxNativeFoldCandidates(axis: WorkbookDimensionAxis, source: XlsxNativeOutlineAxis): WorkbookOutlineLevel[] {
  return workbookOutlineTopology(source.levels).filter(group => source.markers.has(xlsxOutlineMarker(axis, source.summaryBefore, group))
    && (workbookOutlineSpanAt(source.hidden, group.first)?.last ?? -1) >= group.last);
}

/** @param axis - Worksheet dimension. @param source - Native outline flags.
 * @returns One outermost eligible group per marker when the file carries no additional attribution. */
export function inferXlsxNativeFolds(axis: WorkbookDimensionAxis, source: XlsxNativeOutlineAxis): WorkbookOutlineLevel[] {
  const unmatched = new Set(source.markers);
  const groups = xlsxNativeFoldCandidates(axis, source).filter(group => unmatched.delete(xlsxOutlineMarker(axis, source.summaryBefore, group)));
  if (unmatched.size) throw new Error("SpreadsheetML collapse marker has no corresponding hidden outline.");
  return groups;
}

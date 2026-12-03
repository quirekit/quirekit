import type { Element } from "@xmldom/xmldom";
import { copyWorkbookSortState, formatWorkbookColumn, maximumWorkbookSortKeys, parseWorkbookRange, sameWorkbookSortRange,
  workbookFilterSortBody, workbookRangeContains, type WorkbookColorSortKey, type WorkbookIconSortKey, type WorkbookRange, type WorkbookSortState,
  type WorkbookValueSortKey, type WorkbookWorksheetSorts } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, isTrue, readIndex, spreadNs } from "../../opc/xml";
import { xlsxDifferentialColor } from "../../styles/differential";
import type { XlsxDifferentialStyle } from "../../styles/types";
import { readXlsxIconChoice, readXlsxIconReference } from "../conditional/icon-reference";
import { wpsFilterNamespace } from "../filters/rules";
import { decodeXlsxText } from "../text";
import type { XlsxDataSortRegion } from "./types";

/** @param state - A native sort state or named view's sort rules. @returns Validated native collation options. */
export function readXlsxSortSettings(state: Element): Pick<WorkbookSortState, "caseSensitive" | "sortMethod"> | undefined {
  const method = state.getAttribute("sortMethod");
  if (!validBoolean(state, "caseSensitive")
    || state.hasAttribute("sortMethod") && method !== "none" && method !== "pinYin" && method !== "stroke") return;
  return { caseSensitive: isTrue(state.getAttribute("caseSensitive")), sortMethod: method === "pinYin" || method === "stroke" ? method : undefined };
}

/** @param worksheet - Source worksheet. @param sheetId - Workbook identity of the sheet.
 * @param styles - Workbook differential formats. @returns Recognized ordinary worksheet and filter sorts. */
export function readXlsxWorksheetSorts(worksheet: Element, sheetId: string,
  styles: readonly (XlsxDifferentialStyle | undefined)[]): WorkbookWorksheetSorts {
  const direct = readXlsxOwnerSort(worksheet, sheetId, styles);
  const filter = child(worksheet, "autoFilter");
  const region = filter && worksheetFilterSortRegion(filter, sheetId);
  const nested = filter && region && readXlsxOwnerSort(filter, sheetId, styles, region);
  return { ...(direct && { worksheet: direct }), ...(nested && { filter: nested }) };
}

/** @param filter - Ordinary worksheet filter. @param sheetId - Worksheet identity. @returns Its sortable region, if present. */
function worksheetFilterSortRegion(filter: Element, sheetId: string): XlsxDataSortRegion | undefined {
  try {
    const headedRange = parseWorkbookRange(sheetId, filter.getAttribute("ref") ?? "");
    const body = workbookFilterSortBody(headedRange);
    if (body) return { body, headedRange,
      wpsHeader: filter.getAttributeNS(wpsFilterNamespace, "filterBottomFollowUsedRange") === "0" ? headedRange.startRow : undefined };
  } catch { return undefined; }
}

/** @param owner - Worksheet, structured table or AutoFilter. @param sheetId - Worksheet identity.
 * @param styles - Differential colors. @param region - Verified data region for a table or filter owner.
 * @returns A validated definition, leaving any unrecognized source record under its existing preservation policy. */
export function readXlsxOwnerSort(owner: Element, sheetId: string, styles: readonly (XlsxDifferentialStyle | undefined)[],
  region?: XlsxDataSortRegion): WorkbookSortState | undefined {
  const states = children(owner, "sortState");
  const state = states.length === 1 ? states[0] : undefined;
  if (!state || owner.namespaceURI !== spreadNs || state.namespaceURI !== spreadNs || !hasKnownAttributes(state, ["ref", "columnSort", "caseSensitive", "sortMethod"])
    || !validBoolean(state, "columnSort")) return;
  const settings = readXlsxSortSettings(state);
  if (!settings) return;
  const entries = children(state);
  if (!entries.length || entries.length > maximumWorkbookSortKeys) return;
  const across = isTrue(state.getAttribute("columnSort"));
  try {
    const declared = parseWorkbookRange(sheetId, state.getAttribute("ref") ?? "");
    if (region && (across || !sameWorkbookSortRange(declared, region.body)
      && (!region.headedRange || !sameWorkbookSortRange(declared, region.headedRange)))) return;
    const range = region?.body ?? declared;
    const defaults = { range, ...settings };
    const keys = entries.map(entry => {
      const node = readXlsxIconChoice(entry, "sortCondition");
      return node && readXlsxSortCondition(node, declared, across, styles, region?.wpsHeader);
    });
    if (keys.some(key => !key)) return;
    return copyWorkbookSortState(across
      ? { ...defaults, axis: "column", keys: keys.map(key => ({ ...key!.order, row: key!.index + 1 })) }
      : { ...defaults, keys: keys.map(key => ({ ...key!.order, column: formatWorkbookColumn(key!.index) })) });
  } catch { return undefined; }
}

/** @param node - Sort condition in its validated native namespace. @param range - Declared sort rectangle.
 * @param across - Whether records run across columns. @param styles - Differential formats.
 * @param wpsHeader - Verified WPS header row, if present. @param namedColumn - Column resolved from a named sheet view's identity.
 * @returns Coordinate of the comparison lane and its ordered value, color or icon rule. */
export function readXlsxSortCondition(node: Element, range: WorkbookRange, across: boolean,
  styles: readonly (XlsxDifferentialStyle | undefined)[], wpsHeader?: number, namedColumn?: number) {
  if (!hasKnownChildren(node, [])
    || !hasKnownAttributes(node, ["ref", "sortBy", "dxfId", "descending", "iconSet", "iconId", "customList"]) || !validBoolean(node, "descending")) return;
  const key = parseWorkbookRange(range.sheetId, node.getAttribute("ref") ?? "");
  if (across ? key.startRow !== key.endRow : key.startColumn !== key.endColumn) return;
  const recognizedHeading = !across && wpsHeader === key.startRow && key.startRow === key.endRow
    && key.startColumn >= range.startColumn && key.startColumn <= range.endColumn;
  if (namedColumn === undefined && !recognizedHeading && !workbookRangeContains(range, key)) return;
  const index = namedColumn ?? (across ? key.startRow : key.startColumn);
  const descending = isTrue(node.getAttribute("descending"));
  const kind = node.hasAttribute("sortBy") ? node.getAttribute("sortBy") : "value";
  const position = descending ? "last" : "first";
  if (kind === "icon") {
    if (node.hasAttribute("dxfId")) return;
    const icon = namedColumn !== undefined && !node.hasAttribute("iconId") ? null
      : readXlsxIconReference(node, namedColumn !== undefined ? true : undefined);
    if (icon !== undefined) return { index, order: { icon, position } satisfies Omit<WorkbookIconSortKey, "column"> };
    return;
  }
  if (namedColumn === undefined && node.namespaceURI !== spreadNs || node.hasAttribute("iconSet") || node.hasAttribute("iconId")) return;
  let order: Omit<WorkbookValueSortKey, "column"> | Omit<WorkbookColorSortKey, "column">;
  if (kind === "value" && !node.hasAttribute("dxfId")) {
    const customList = node.hasAttribute("customList") ? decodeXlsxText(node.getAttribute("customList") ?? "").split(",") : undefined;
    order = { direction: descending ? "desc" : "asc", ...(customList && { customList }) };
  } else if (kind === "cellColor" || kind === "fontColor") {
    const source = kind === "cellColor" ? "fill" : "font";
    const color = xlsxDifferentialColor(styles[readIndex(node, "dxfId") ?? -1], source);
    if (color === undefined) return;
    order = { source, color, position };
  } else return;
  return { index, order };
}

/** @param node - XML element. @param name - Optional boolean attribute. @returns Whether it uses standard lexical values. */
function validBoolean(node: Element, name: string): boolean {
  return !node.hasAttribute(name) || ["0", "1", "true", "false"].includes(node.getAttribute(name) ?? "");
}

import type { Element } from "@xmldom/xmldom";
import type { WorkbookTableStyleElement, WorkbookTableStyleElements, WorkbookTableStyleRegion } from "@quirekit/workbook";
import { child, children, isTrue, readIndex, spreadNs } from "../../opc/xml";
import type { styleColorReader } from "../../styles/color";
import { createXlsxBuiltinTableStyles } from "./builtin";
import { defaultWorkbookStructuredTableStyle } from "@quirekit/workbook";
import { readXlsxTableDifferential } from "./differential";

const regions = ["wholeTable", "firstColumnStripe", "secondColumnStripe", "firstRowStripe", "secondRowStripe",
  "lastColumn", "firstColumn", "headerRow", "totalRow", "firstHeaderCell", "lastHeaderCell", "firstTotalCell", "lastTotalCell"] as const satisfies readonly WorkbookTableStyleRegion[];
const regionNames = new Set<string>(regions);
const flags: Partial<Record<WorkbookTableStyleRegion, string>> = {
  firstColumn: "showFirstColumn", lastColumn: "showLastColumn",
  firstColumnStripe: "showColumnStripes", secondColumnStripe: "showColumnStripes",
  firstRowStripe: "showRowStripes", secondRowStripe: "showRowStripes"
};

/** @param node - Custom style in the workbook. @param records - Workbook differentials by native index.
 * @param color - Source workbook palette. @returns Supported elements, independent of source ordering. */
function readCustomStyle(node: Element, records: readonly Element[], color: ReturnType<typeof styleColorReader>): WorkbookTableStyleElements {
  const result: Partial<Record<WorkbookTableStyleRegion, WorkbookTableStyleElement>> = {};
  for (const element of children(node, "tableStyleElement")) {
    const key = element.getAttribute("type") ?? "";
    const style = records[readIndex(element, "dxfId") ?? -1];
    const size = readIndex(element, "size");
    if (!regionNames.has(key) || style?.namespaceURI !== spreadNs || style.localName !== "dxf") continue;
    result[key as WorkbookTableStyleRegion] = { ...readXlsxTableDifferential(style, color), ...(size && { size }) };
  }
  return result;
}

/** @param stylesheet - Native workbook styles. @param theme - Theme colors in SpreadsheetML order.
 * @param color - Workbook palette. @returns Reader of built-in and custom style appearances for each table. */
export function createXlsxTableStyleReader(stylesheet: Element | undefined, theme: readonly string[], color: ReturnType<typeof styleColorReader>) {
  const catalog = stylesheet && child(stylesheet, "tableStyles");
  const dxfs = stylesheet && child(stylesheet, "dxfs");
  const defaults = catalog?.getAttribute("defaultTableStyle")?.toLowerCase() || "tablestylemedium2";
  const records = dxfs ? children(dxfs) : [];
  const custom = new Map<string, Element>();
  if (catalog) for (const entry of children(catalog, "tableStyle")) {
    const name = entry.getAttribute("name")?.toLowerCase();
    if (name && entry.namespaceURI === spreadNs && !["0", "false"].includes(entry.getAttribute("table") ?? "")) custom.set(name, entry);
  }
  const builtin = createXlsxBuiltinTableStyles(theme);
  const decoded = new Map<string, WorkbookTableStyleElements>();
  /** @param name - Style key from the source. @returns A declared table style if supported. */
  function resolve(name: string): WorkbookTableStyleElements | undefined {
    const saved = decoded.get(name);
    const definition = custom.get(name);
    if (saved || !definition) return saved ?? builtin(name);
    const style = readCustomStyle(definition, records, color);
    decoded.set(name, style);
    return style;
  }

  /** @param info - Native tableStyleInfo, if declared. @returns Differential elements enabled for this table. */
  function read(info: Element | undefined): WorkbookTableStyleElements {
    if (info?.namespaceURI !== spreadNs) return {};
    const name = info.getAttribute("name")?.toLowerCase();
    const style = (name && resolve(name)) || resolve(defaults);
    if (!style) return {};
    return Object.fromEntries(regions.flatMap(region => {
      const value = style[region], flag = flags[region];
      return value && (!flag || isTrue(info.getAttribute(flag))) ? [[region, value]] : [];
    }));
  }
  const { wholeTable, headerRow, firstRowStripe } = builtin(defaultWorkbookStructuredTableStyle.toLowerCase())!;
  const authored: WorkbookTableStyleElements = { wholeTable: wholeTable!, headerRow: headerRow!, firstRowStripe: firstRowStripe! };
  return Object.assign(read, { authored });
}

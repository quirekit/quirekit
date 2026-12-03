import type { Element } from "@xmldom/xmldom";
import { copyWorkbookTextRuns, type WorkbookTextCell, type WorkbookTextRun, type WorkbookTextStyle } from "@quirekit/workbook";
import { child, children, readSize, spreadNs } from "../opc/xml";
import type { styleColorReader } from "../styles/color";
import { decodeXlsxText, encodeXlsxText, insertXlsxText } from "./text";

const flags = { b: "bold", i: "italic", u: "underline", strike: "strike" } as const;

/** @param node - Inline or shared string. @param color - Color resolver using workbook theme and palette.
 * @returns Literal text plus the supported native font attributes on each run. */
export function readXlsxTextCell(node: Element, color: ReturnType<typeof styleColorReader>): WorkbookTextCell {
  let value = "";
  const runs: WorkbookTextRun[] = [];
  for (const item of children(node)) {
    const text = item.localName === "r" ? child(item, "t") : item.localName === "t" ? item : undefined;
    if (!text) continue;
    const start = value.length;
    value += decodeXlsxText(text.textContent ?? "");
    const properties = item.localName === "r" ? child(item, "rPr") : undefined;
    if (properties && value.length > start) runs.push({ start, end: value.length, style: readRunStyle(properties, color) });
  }
  const textRuns = copyWorkbookTextRuns(value, runs);
  return { kind: "value", value, ...(textRuns && { textRuns }) };
}

/** @param properties - Current run font in SpreadsheetML. @param color - Resolved theme and palette.
 * @returns Supported attributes without synthesizing attributes absent in the run. */
function readRunStyle(properties: Element, color: ReturnType<typeof styleColorReader>): WorkbookTextStyle {
  const fontFamily = child(properties, "rFont")?.getAttribute("val");
  const fontSize = readSize(child(properties, "sz"), "val");
  const foreground = color(child(properties, "color"));
  const decoration = Object.entries(flags).flatMap(([name, field]) => {
    const flag = child(properties, name);
    return flag ? [[field, !["0", "false", "none"].includes(flag.getAttribute("val") ?? "")]] : [];
  });
  return { ...Object.fromEntries(decoration), ...(fontFamily && fontFamily.length <= 128 && { fontFamily }),
    ...(fontSize !== undefined && fontSize >= 1 && fontSize <= 409 && { fontSize }), ...(foreground && { color: foreground }) };
}

/** @param inline - New inline string container. @param input - Text with canonical ordered runs. */
export function writeXlsxTextCell(inline: Element, { value, textRuns }: WorkbookTextCell): void {
  if (!textRuns?.length) { insertXlsxText(inline.ownerDocument!, inline, "t", encodeXlsxText(value)); return; }
  let offset = 0;
  for (const { start, end, style } of textRuns) {
    if (start > offset) writeRun(inline, value.slice(offset, start));
    writeRun(inline, value.slice(start, end), style);
    offset = end;
  }
  if (offset < value.length) writeRun(inline, value.slice(offset));
}

/** @param inline - Inline string owner. @param text - This run's literal text. @param style - Optional font override. */
function writeRun(inline: Element, text: string, style?: WorkbookTextStyle): void {
  const document = inline.ownerDocument!;
  const run = document.createElementNS(spreadNs, "r");
  inline.appendChild(run);
  if (style) {
    const properties = document.createElementNS(spreadNs, "rPr");
    run.appendChild(properties);
    /** @param name - Native font attribute. @param value - Value to emit if present. @param key - SpreadsheetML attribute name. */
    function property(name: string, value: string | number | undefined, key = "val"): void {
      if (value === undefined) return;
      const element = document.createElementNS(spreadNs, name);
      element.setAttribute(key, String(value));
      properties.appendChild(element);
    }
    property("rFont", style.fontFamily);
    for (const [name, field] of Object.entries(flags)) {
      const flag = style[field];
      if (flag !== undefined) property(name, name === "u" ? flag ? "single" : "none" : flag ? 1 : 0);
    }
    if (style.color) property("color", "FF" + style.color.slice(1), "rgb");
    property("sz", style.fontSize);
  }
  insertXlsxText(document, run, "t", encodeXlsxText(text));
}

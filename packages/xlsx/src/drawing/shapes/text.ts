import type { WorkbookShapeStyle } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, readIndex } from "../../opc/xml";
import { drawingMainNamespace } from "../namespaces";
import { worksheetShapeColor } from "./paint";
import type { XlsxWorksheetShapeTheme } from "./types";

const horizontal = { l: "left", ctr: "center", r: "right" } as const;
const vertical = { t: "top", ctr: "center", b: "bottom" } as const;

/** @param node - Native uniform character properties. @param style - Paragraph's effective defaults.
 * @param theme - Source workbook palette. @returns A uniform text style, if no rich effects would be lost. */
function runStyle(node: Element | undefined, style: WorkbookShapeStyle, theme: XlsxWorksheetShapeTheme): WorkbookShapeStyle | undefined {
  if (!node) return style;
  if (!hasKnownAttributes(node, ["lang", "altLang", "dirty", "sz", "b", "i"])
    || !hasKnownChildren(node, ["solidFill", "latin", "ea", "cs"])) return;
  const authoredSize = readIndex(node, "sz"), fill = child(node, "solidFill");
  const bold = node.getAttribute("b"), italic = node.getAttribute("i");
  if (node.hasAttribute("sz") && authoredSize === undefined || [bold, italic].some(value => !["", null, "0", "1", "true", "false"].includes(value))) return;
  const faces = children(node).filter(member => ["latin", "ea", "cs"].includes(member.localName ?? ""));
  if (faces.some(member => !hasKnownAttributes(member, ["typeface"]) || !hasKnownChildren(member, []))) return;
  const names = new Set(faces.map(member => member.getAttribute("typeface")).filter(Boolean));
  if (names.size > 1) return;
  const name = names.values().next().value;
  const family = name === "+mn-lt" ? theme.fonts.minor : name === "+mj-lt" ? theme.fonts.major : name ?? style.font;
  const color = fill ? worksheetShapeColor(fill, theme) : style.color;
  if (!color || fill && !hasKnownAttributes(fill, [])) return;
  return { ...style, ...(family && { font: family }), color, size: authoredSize === undefined ? style.size : authoredSize / 100,
    ...(bold && { bold: bold === "1" || bold === "true" }), ...(italic && { italic: italic === "1" || italic === "true" }) };
}

/** @param left - First rendered span. @param right - Another span. @returns Whether both can share one uniform style. */
function sameTextStyle(left: WorkbookShapeStyle, right: WorkbookShapeStyle): boolean {
  return left.color === right.color && left.font === right.font && left.size === right.size
    && Boolean(left.bold) === Boolean(right.bold) && Boolean(left.italic) === Boolean(right.italic) && left.horizontal === right.horizontal;
}

/** @param body - Standard text body. @param style - Previously resolved paint and base typography. @param theme - Native color context.
 * @returns Plain paragraphs and a uniform paint description. */
export function readWorksheetShapeText(body: Element | undefined, style: WorkbookShapeStyle, theme: XlsxWorksheetShapeTheme) {
  if (!body) return { text: "", style };
  if (!hasKnownAttributes(body, []) || children(body).some(node => node.namespaceURI !== drawingMainNamespace
    || !["bodyPr", "lstStyle", "p"].includes(node.localName ?? ""))) return;
  const props = child(body, "bodyPr"), list = child(body, "lstStyle");
  if (!props || !hasKnownAttributes(props, ["wrap", "rtlCol", "anchor", "anchorCtr", "vertOverflow", "horzOverflow"])
    || !hasKnownChildren(props, ["noAutofit"]) || list && (!hasKnownAttributes(list, []) || !hasKnownChildren(list, []))) return;
  const autofit = child(props, "noAutofit");
  if (autofit && (!hasKnownAttributes(autofit, []) || !hasKnownChildren(autofit, []))) return;
  if (!["", "square"].includes(props.getAttribute("wrap") ?? "") || !["", "0", "false"].includes(props.getAttribute("rtlCol") ?? "")
    || !["", "clip"].includes(props.getAttribute("vertOverflow") ?? "") || !["", "clip"].includes(props.getAttribute("horzOverflow") ?? "")) return;
  const anchor = props.getAttribute("anchor") || "t";
  const centered = props.getAttribute("anchorCtr") || "0";
  if (!Object.hasOwn(vertical, anchor) || !["0", "1", "true", "false"].includes(centered)) return;
  const base: WorkbookShapeStyle = { ...style, vertical: vertical[anchor as keyof typeof vertical],
    horizontal: centered === "1" || centered === "true" ? "center" : "left" };
  let uniform: WorkbookShapeStyle | undefined, emptyStyle: WorkbookShapeStyle | undefined;
  const paragraphs: string[] = [];
  for (const paragraph of children(body, "p")) {
    if (!hasKnownAttributes(paragraph, []) || children(paragraph).some(node => node.namespaceURI !== drawingMainNamespace
      || !["pPr", "r", "br", "endParaRPr"].includes(node.localName ?? ""))) return;
    const paragraphProps = child(paragraph, "pPr");
    const align = paragraphProps?.getAttribute("algn");
    if (paragraphProps && (!hasKnownAttributes(paragraphProps, ["algn"]) || !hasKnownChildren(paragraphProps, ["defRPr"]))
      || align && !Object.hasOwn(horizontal, align)) return;
    const paragraphStyle = runStyle(paragraphProps && child(paragraphProps, "defRPr"),
      align ? { ...base, horizontal: horizontal[align as keyof typeof horizontal] } : base, theme);
    if (!paragraphStyle) return;
    let text = "";
    for (const node of children(paragraph)) {
      if (node.localName === "pPr") continue;
      if (node.localName === "endParaRPr") {
        emptyStyle = runStyle(node, paragraphStyle, theme);
        if (!emptyStyle) return;
        continue;
      }
      if (!hasKnownAttributes(node, []) || !hasKnownChildren(node, node.localName === "br" ? ["rPr"] : ["rPr", "t"])) return;
      const content = child(node, "t"), span = runStyle(child(node, "rPr"), paragraphStyle, theme);
      if (!span || content && !hasKnownChildren(content, [])) return;
      const part = node.localName === "br" ? "\n" : content?.textContent ?? "";
      if (!part) continue;
      if (uniform && !sameTextStyle(uniform, span)) return;
      uniform = span;
      text += part;
    }
    paragraphs.push(text);
  }
  return { text: paragraphs.join("\n"), style: uniform ?? emptyStyle ?? base };
}

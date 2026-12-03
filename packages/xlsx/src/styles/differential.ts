import type { Document, Element } from "@xmldom/xmldom";
import { workbookProgressNumberFormat, type WorkbookFilterColorSource } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { child, children, readIndex, spreadNs } from "../opc/xml";
import type { styleColorReader } from "./color";
import type { XlsxDifferentialStyle } from "./types";

const fontFields = [["b", "bold"], ["i", "italic"], ["u", "underline"], ["strike", "strike"]] as const;

/** @param style - A referenced differential style. @param source - The criterion's color channel.
 * @param fontFromFill - Whether a producer uses a lone fill to store the font color.
 * @returns An explicit color, null for no fill, or undefined for an unsupported style. */
export function xlsxDifferentialColor(style: XlsxDifferentialStyle | undefined, source: WorkbookFilterColorSource,
  fontFromFill = false): string | null | undefined {
  if (source === "fill") return style?.noFill ? null : style?.background;
  return style?.color ?? (fontFromFill && style && Object.keys(style).length === 1 ? style.background : undefined);
}

/** @param source - Requested color channel. @param color - Exact comparison color or no fill.
 * @returns A differential containing only this criterion's color. */
export function xlsxColorDifferential(source: WorkbookFilterColorSource, color: string | null): XlsxDifferentialStyle {
  return color === null ? { noFill: true } : source === "fill" ? { background: color } : { color };
}

/** @param node - Native on/off element. @param underline - Whether this is the underline enumeration.
 * @returns The explicit style override, if valid. */
function fontFlag(node: Element, underline: boolean): boolean | undefined {
  if (!hasKnownChildren(node, []) || !hasKnownAttributes(node, ["val"])) return undefined;
  const value = node.getAttribute("val");
  if (underline) return !node.hasAttribute("val") || value === "single" ? true : value === "none" ? false : undefined;
  return !node.hasAttribute("val") || value === "1" || value === "true" ? true : value === "0" || value === "false" ? false : undefined;
}

/** @param node - Differential format. @param color - Resolver for its associated theme and palette.
 * @param namespace - Namespace of the dxf wrapper, whose children remain standard style records.
 * @returns The supported incremental style or undefined for an unmodeled record. */
export function readXlsxDifferential(node: Element, color: ReturnType<typeof styleColorReader>, namespace = spreadNs): XlsxDifferentialStyle | undefined {
  if (node.namespaceURI !== namespace || !hasKnownAttributes(node, []) || !hasKnownChildren(node, ["font", "fill", "numFmt"], spreadNs)) return undefined;
  const style: Record<string, string | boolean> = {};
  const font = child(node, "font");
  if (font) {
    if (!hasKnownAttributes(font, []) || !hasKnownChildren(font, [...fontFields.map(([tag]) => tag), "color"])) return undefined;
    for (const [tag, key] of fontFields) {
      const entry = child(font, tag);
      if (!entry) continue;
      const value = fontFlag(entry, tag === "u");
      if (value === undefined) return undefined;
      style[key] = value;
    }
    const foreground = child(font, "color");
    if (foreground) {
      const value = color(foreground);
      if (!value || !hasKnownAttributes(foreground, ["rgb", "theme", "indexed", "tint"])) return undefined;
      style.color = value;
    }
  }
  const fill = child(node, "fill");
  if (fill) {
    const pattern = child(fill, "patternFill");
    if (!pattern || !hasKnownAttributes(fill, []) || !hasKnownChildren(fill, ["patternFill"])
      || !hasKnownChildren(pattern, ["fgColor", "bgColor"]) || !hasKnownAttributes(pattern, ["patternType"])) return undefined;
    const type = pattern.getAttribute("patternType");
    if (type === "none" && !children(pattern).length) style.noFill = true;
    else {
      if (type && type !== "solid") return undefined;
      const foreground = child(pattern, "fgColor"), background = child(pattern, "bgColor");
      const selected = type === "solid" ? foreground ?? background : background ?? foreground;
      const value = selected && color(selected);
      if (!value || !hasKnownAttributes(selected!, ["rgb", "theme", "indexed", "tint"])) return undefined;
      style.background = value;
    }
  }
  const numbers = children(node, "numFmt");
  if (numbers.length) {
    const format = numbers[0]!;
    if (numbers.length !== 1 || readIndex(format, "numFmtId") !== 9 || format.getAttribute("formatCode") !== workbookProgressNumberFormat
      || !hasKnownAttributes(format, ["numFmtId", "formatCode"]) || !hasKnownChildren(format, [])) return undefined;
    return { ...style, progressPercent: true };
  }
  return Object.keys(style).length ? style : undefined;
}

/** @param document - Owner of the style nodes. @param style - Incremental style.
 * @param node - Optional wrapper in an extended worksheet rule. @returns Native dxf record. */
export function writeXlsxDifferential(document: Document, style: XlsxDifferentialStyle, node = document.createElementNS(spreadNs, "dxf")): Element {
  const font = document.createElementNS(spreadNs, "font");
  for (const [tag, key] of fontFields) {
    const value = style[key];
    if (value === undefined) continue;
    const property = document.createElementNS(spreadNs, tag);
    property.setAttribute("val", tag === "u" ? value ? "single" : "none" : value ? "1" : "0");
    font.appendChild(property);
  }
  if (style.color) {
    const color = document.createElementNS(spreadNs, "color");
    color.setAttribute("rgb", "FF" + style.color.slice(1).toUpperCase());
    font.appendChild(color);
  }
  if (font.hasChildNodes()) node.appendChild(font);
  if (style.progressPercent) {
    const format = document.createElementNS(spreadNs, "numFmt");
    format.setAttribute("numFmtId", "9");
    format.setAttribute("formatCode", workbookProgressNumberFormat);
    node.appendChild(format);
  }
  if (style.background || style.noFill) {
    // Excel encodes a differential background in bgColor, independently of normal fills.
    const fill = document.createElementNS(spreadNs, "fill");
    const pattern = document.createElementNS(spreadNs, "patternFill");
    if (style.background) {
      const background = document.createElementNS(spreadNs, "bgColor");
      background.setAttribute("rgb", "FF" + style.background.slice(1).toUpperCase());
      pattern.appendChild(background);
    } else pattern.setAttribute("patternType", "none");
    fill.appendChild(pattern);
    node.appendChild(fill);
  }
  return node;
}

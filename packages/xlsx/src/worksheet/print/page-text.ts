import type { Element } from "@xmldom/xmldom";
import {
  escapeWorkbookPrintText, formatWorkbookPrintField, replaceWorkbookPrintFields, workbookPrintTextPositions,
  type WorkbookPrintPageText, type WorkbookPrintPageTextVariant, type WorkbookPrintTextField, type WorkbookPrintTextPosition,
  type WorkbookPrintTextSection, type WorkbookPrintTextSections, type WorkbookTextStyle
} from "@quirekit/workbook";
import { child, children, isTrue, spreadNs } from "../../opc/xml";
import { decodeXlsxText, encodeXlsxText, insertXlsxText } from "../text";
import { afterXlsxPrintElements, ensureXlsxPrintElement } from "./elements";

const fieldCodes: Readonly<Record<WorkbookPrintTextField, string>> = { page: "P", pages: "N", sheet: "A", file: "F", date: "D", time: "T" };
const fieldsByCode = new Map(Object.entries(fieldCodes).map(([key, code]) => [code, key as WorkbookPrintTextField]));
const positionCodes: Readonly<Record<WorkbookPrintTextPosition, string>> = { left: "L", center: "C", right: "R" };
const positionsByCode = new Map(Object.entries(positionCodes).map(([position, code]) => [code, position as WorkbookPrintTextPosition]));
const nativeElements = ["oddHeader", "oddFooter", "evenHeader", "evenFooter", "firstHeader", "firstFooter"] as const;
const nativeFlags = ["differentFirst", "differentOddEven", "scaleWithDoc", "alignWithMargins"] as const;
const booleanTextStyles = { B: "bold", I: "italic", U: "underline", S: "strike" } as const;
const unsupported = "工作表含暂未支持的页眉页脚图片、字段或混合格式。";

/** @param specification - Native font name and style. @returns Uniform section font. */
function sectionFont(specification: string): WorkbookTextStyle {
  const [family, formatting = "", extra] = specification.split(",");
  if (extra !== undefined) throw new Error(unsupported);
  const method = formatting.toLowerCase().trim();
  const normal = ["", "-", "regular", "normal", "常规", "标准"].includes(method);
  const bold = ["bold", "bold italic", "加粗", "粗体", "粗斜体", "加粗 倾斜"].includes(method);
  const italic = ["italic", "bold italic", "斜体", "倾斜", "粗斜体", "加粗 倾斜"].includes(method);
  if (!normal && !bold && !italic) throw new Error(unsupported);
  return { ...(family && family !== "-" && { fontFamily: family }), ...(bold && { bold }), ...(italic && { italic }) };
}

/** @param value - Native instructions for a header or footer. @returns Canonical text in each of its occupied positions. */
function readSections(value: string): WorkbookPrintTextSections | undefined {
  const sections: Partial<Record<WorkbookPrintTextPosition, WorkbookPrintTextSection>> = {};
  let position: WorkbookPrintTextPosition = "center", text = "", literal = "", style: WorkbookTextStyle = {};
  /** Appends the complete literal run so escaping can see neighboring braces. */
  function flushLiteral(): void { text += escapeWorkbookPrintText(literal); literal = ""; }
  /** Records one section with its own initial font. */
  function flushSection(): void {
    flushLiteral();
    if (text) {
      if (sections[position]) throw new Error(unsupported);
      sections[position] = { text, ...(Object.keys(style).length && { style }) };
    }
    text = "";
    style = {};
  }
  // Native codes are parsed in lexical order because both text and font state belong to the current section.
  for (const match of value.matchAll(/[^&]+|&(?:P[+-]\d+|B&B|"[^"]*"|\d+|K[0-9a-fA-F]{6}|[\s\S])|&/gu)) {
    const token = match[0];
    if (!token.startsWith("&") || token === "&&") {
      literal += token === "&&" ? "&" : token;
      continue;
    }
    if (token === "&B&B") continue;
    const code = token.slice(1);
    const nextPosition = positionsByCode.get(code), field = fieldsByCode.get(code);
    if (nextPosition) { flushSection(); position = nextPosition; continue; }
    if (field) { flushLiteral(); text += formatWorkbookPrintField(field); continue; }
    if (literal || text) throw new Error(unsupported);
    const toggle = booleanTextStyles[code as keyof typeof booleanTextStyles];
    if (toggle) style = { ...style, [toggle]: !style[toggle] };
    else if (code.startsWith('"') && code.endsWith('"') && code.length >= 2) style = { ...style, ...sectionFont(code.slice(1, -1)) };
    else if (/^\d+$/u.test(code)) style = { ...style, fontSize: Number(code) };
    else if (/^K[0-9a-f]{6}$/iu.test(code)) style = { ...style, color: "#" + code.slice(1).toUpperCase() };
    else throw new Error(unsupported);
  }
  flushSection();
  if (Object.keys(sections).length) return sections;
}

/** @param sheet - Source worksheet. @returns Supported headers and footers at their original page variants. */
export function readXlsxPrintPageText(sheet: Element): WorkbookPrintPageText | undefined {
  const roots = children(sheet, "headerFooter");
  if (child(sheet, "legacyDrawingHF") || roots.length > 1) throw new Error(unsupported);
  const [node] = roots;
  if (!node) return;
  const entries = children(node);
  if (node.namespaceURI !== spreadNs || Array.from(node.attributes).some(attr => attr.namespaceURI ||
    !nativeFlags.some(flag => flag === attr.name) || !["0", "1", "false", "true"].includes(attr.value)) ||
    new Set(entries.map(element => element.localName)).size !== entries.length ||
    entries.some(entry => entry.namespaceURI !== spreadNs || !nativeElements.some(name => name === entry.localName)
      || entry.attributes.length || children(entry).length)) throw new Error(unsupported);
  /** @param prefix - Physical page variant. @returns Text positions and formatting supported for that variant. */
  function variant(prefix: "odd" | "first" | "even"): WorkbookPrintPageTextVariant {
    const header = readSections(decodeXlsxText(child(node!, prefix + "Header")?.textContent ?? ""));
    const footer = readSections(decodeXlsxText(child(node!, prefix + "Footer")?.textContent ?? ""));
    return { ...(header && { header }), ...(footer && { footer }) };
  }
  const regular = variant("odd");
  const first = isTrue(node.getAttribute("differentFirst")) ? variant("first") : undefined;
  const even = isTrue(node.getAttribute("differentOddEven")) ? variant("even") : undefined;
  const scaleWithDocument = node.hasAttribute("scaleWithDoc") && !isTrue(node.getAttribute("scaleWithDoc")) ? false : undefined;
  const alignWithMargins = node.hasAttribute("alignWithMargins") && !isTrue(node.getAttribute("alignWithMargins")) ? false : undefined;
  const result = { ...regular, ...(first && { first }), ...(even && { even }),
    ...(scaleWithDocument === false && { scaleWithDocument }), ...(alignWithMargins === false && { alignWithMargins }) };
  if (Object.keys(result).length) return result;
}

/** @param section - Saved text and optional font. @returns Native section body, without its placement marker. */
function writeSection({ text, style = {} }: WorkbookPrintTextSection): string {
  let followsPageNumber = false;
  const content = replaceWorkbookPrintFields(text, value => {
    // A pair of cancelling markers disambiguates a literal sign from a native page-number offset.
    const separator = followsPageNumber && /^[+-]\d/u.test(value) ? "&B&B" : "";
    if (value) followsPageNumber = false;
    return separator + value.replaceAll("&", "&&");
  }, field => {
    followsPageNumber = field === "page";
    return "&" + fieldCodes[field];
  });
  const { fontFamily, fontSize, bold, italic, underline, strike, color } = style;
  const size = fontSize ? "&" + fontSize : "";
  const marks = (bold ? "&B" : "") + (italic ? "&I" : "") + (underline ? "&U" : "") + (strike ? "&S" : "")
    + (color ? "&K" + color.slice(1) : "");
  const separator = size && !marks && /^\d/u.test(content) ? "&B&B" : "";
  return (fontFamily ? '&"' + fontFamily + ',Regular"' : "") + size + marks + separator + content;
}

/** @param sheet - Mutable worksheet. @param pageText - Authored decorations for its pages. */
export function writeXlsxPrintPageText(sheet: Element, pageText: WorkbookPrintPageText | undefined): void {
  const prior = child(sheet, "headerFooter");
  if (prior) sheet.removeChild(prior);
  if (!pageText) return;
  const node = ensureXlsxPrintElement(sheet, "headerFooter", ["rowBreaks", "colBreaks", ...afterXlsxPrintElements]);
  if (pageText.first) node.setAttribute("differentFirst", "1");
  if (pageText.even) node.setAttribute("differentOddEven", "1");
  if (pageText.scaleWithDocument === false) node.setAttribute("scaleWithDoc", "0");
  if (pageText.alignWithMargins === false) node.setAttribute("alignWithMargins", "0");
  for (const name of nativeElements) {
    const variant = name.startsWith("first") ? pageText.first : name.startsWith("even") ? pageText.even : pageText;
    const sections = name.endsWith("Header") ? variant?.header : variant?.footer;
    const value = workbookPrintTextPositions.map(position => {
      const section = sections?.[position];
      return section ? "&" + positionCodes[position] + writeSection(section) : "";
    }).join("");
    if (value) insertXlsxText(sheet.ownerDocument!, node, name, encodeXlsxText(value));
  }
}

import { XMLSerializer, type Element } from "@xmldom/xmldom";
import { strToU8 } from "fflate";
import { defaultWorkbookNormalFont, type WorkbookCellFormat } from "@quirekit/workbook";
import { child, children, parsePart, readIndex, rootOf, spreadNs } from "../opc/xml";
import { builtinNumberFormats } from "./numbers";
import { writeXlsxAlignment, writeXlsxBorder, writeXlsxFont, xlsxFill } from "./parts";
import { appliedStyleIndex } from "./reference";
import { writeXlsxDifferential } from "./differential";
import type { XlsxDifferentialStyle } from "./types";
import { writeXlsxComplement } from "./checkbox/style";

const collections = ["numFmts", "fonts", "fills", "borders", "cellStyleXfs", "cellXfs", "cellStyles", "dxfs", "tableStyles", "colors", "extLst"];
const initialStyles = `<styleSheet xmlns="${spreadNs}">
<fonts count="1"><font><sz val="${defaultWorkbookNormalFont.fontSize}"/><color theme="1"/><name val="${defaultWorkbookNormalFont.fontFamily}"/><family val="2"/><scheme val="minor"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/**
 * @param root - Style sheet element.
 * @param name - Child collection.
 * @returns Existing or correctly ordered collection.
 */
function ensureCollection(root: Element, name: string): Element {
  const existing = child(root, name);
  if (existing) return existing;
  const node = root.ownerDocument!.createElementNS(spreadNs, name);
  const index = collections.indexOf(name);
  const next = children(root).find(entry => collections.indexOf(entry.localName ?? "") > index);
  root.insertBefore(node, next ?? null);
  return node;
}

/**
 * @param root - Style sheet element.
 * @param name - Indexed collection.
 * @param tag - One collection item.
 * @returns Original records and indexes of appended derived records.
 */
function indexedStyles(root: Element, name: string, tag: string) {
  const collection = ensureCollection(root, name);
  const nodes = children(collection, tag);
  const serializer = new XMLSerializer();
  const indexes = new Map(nodes.map((entry, index) => [serializer.serializeToString(entry), index]));
  return {
    nodes,
    /** @param entry - Derived style. @returns Shared style index. */
    add(entry: Element): number {
      const key = serializer.serializeToString(entry);
      const found = indexes.get(key);
      if (found !== undefined) return found;
      const index = nodes.length;
      collection.appendChild(entry);
      nodes.push(entry);
      indexes.set(key, index);
      collection.setAttribute("count", String(nodes.length));
      return index;
    }
  };
}

/**
 * @param bytes - Original styles, if the workbook owns them.
 * @param path - Name of the package part.
 * @param checkboxComplement - Known mapper index for checkbox styles.
 * @returns Style part and registration of overrides relative to the original indices.
 */
export function createXlsxStyleWriter(bytes: Uint8Array | undefined, path: string, checkboxComplement?: number) {
  const document = parsePart(bytes ?? strToU8(initialStyles), path);
  const root = rootOf(document, spreadNs, "styleSheet");
  const fonts = indexedStyles(root, "fonts", "font");
  const fills = indexedStyles(root, "fills", "fill");
  const borders = indexedStyles(root, "borders", "border");
  const xfs = indexedStyles(root, "cellXfs", "xf");
  let differentials: ReturnType<typeof indexedStyles> | undefined;
  const bases = children(child(root, "cellStyleXfs") ?? root, "xf");
  const numbers = new Map([...builtinNumberFormats].map(([id, name]) => [name, id]));
  const custom = child(root, "numFmts");
  let nextNumberId = 164;
  for (const entry of custom ? children(custom, "numFmt") : []) {
    const id = readIndex(entry, "numFmtId");
    const code = entry.getAttribute("formatCode");
    if (id !== undefined && code) {
      for (const [builtin, index] of numbers) if (index === id && builtin !== code) numbers.delete(builtin);
      numbers.set(code, id);
      nextNumberId = Math.max(nextNumberId, id + 1);
    }
  }
  const registered = new Map<string, number>();

  /** @param code - Excel display code. @returns Built-in or registered custom id. */
  function numberId(code: string): number {
    if (code.toLowerCase() === "general") return 0;
    const matched = numbers.get(code);
    if (matched !== undefined) return matched;
    const table = ensureCollection(root, "numFmts");
    const node = document.createElementNS(spreadNs, "numFmt");
    const id = nextNumberId++;
    node.setAttribute("numFmtId", String(id));
    node.setAttribute("formatCode", code);
    table.appendChild(node);
    table.setAttribute("count", String(children(table, "numFmt").length));
    numbers.set(code, id);
    return id;
  }

  /** @param node - Source record. @param name - Expected node kind. @returns Safe independent record. */
  function clone(node: Element | undefined, name: string): Element {
    return node ? node.cloneNode(true) as Element : document.createElementNS(spreadNs, name);
  }

  /** @param index - Original cellXfs index. @param patch - Authored overrides.
   * @param checkbox - Explicit feature style change, when needed. @returns Derived index. */
  function add(index: number, patch: WorkbookCellFormat, checkbox?: boolean): number {
    const key = index + ":" + JSON.stringify(patch) + ":" + String(checkbox);
    const prior = registered.get(key);
    if (prior !== undefined) return prior;
    const xf = clone(xfs.nodes[index] ?? xfs.nodes[0], "xf");
    const base = bases[readIndex(xf, "xfId") ?? 0];
    if ([patch.fontFamily, patch.fontSize, patch.bold, patch.italic, patch.underline, patch.strike, patch.color].some(value => value !== undefined)) {
      const font = clone(fonts.nodes[appliedStyleIndex(xf, base, "fontId", "applyFont") ?? 0], "font");
      writeXlsxFont(font, patch);
      xf.setAttribute("fontId", String(fonts.add(font)));
      xf.setAttribute("applyFont", "1");
    }
    if (patch.background !== undefined) {
      xf.setAttribute("fillId", String(fills.add(xlsxFill(document, patch.background))));
      xf.setAttribute("applyFill", "1");
    }
    if (patch.borders !== undefined) {
      const border = clone(borders.nodes[appliedStyleIndex(xf, base, "borderId", "applyBorder") ?? 0], "border");
      writeXlsxBorder(border, patch.borders);
      xf.setAttribute("borderId", String(borders.add(border)));
      xf.setAttribute("applyBorder", "1");
    }
    if (patch.horizontal !== undefined || patch.vertical !== undefined || patch.indent !== undefined || patch.wrap !== undefined || patch.shrinkToFit !== undefined) {
      writeXlsxAlignment(xf, base && child(base, "alignment"), patch);
    }
    if (patch.numberFormat !== undefined) {
      xf.setAttribute("numFmtId", String(numberId(patch.numberFormat)));
      xf.setAttribute("applyNumberFormat", "1");
    }
    if (checkbox !== undefined) {
      if (checkbox && checkboxComplement === undefined) throw new Error("XLSX 缺少复选框样式部件。");
      writeXlsxComplement(xf, checkbox ? checkboxComplement! : null);
    }
    const result = xfs.add(xf);
    registered.set(key, result);
    return result;
  }
  return {
    document, add,
    /** @param style - Incremental conditional style. @returns Stable differential style index. */
    addDifferential(style: XlsxDifferentialStyle): number {
      differentials ??= indexedStyles(root, "dxfs", "dxf");
      return differentials.add(writeXlsxDifferential(document, style));
    }
  };
}

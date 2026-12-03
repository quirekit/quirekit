import type { Document, Element } from "@xmldom/xmldom";
import { formatWorkbookRange, usesWorkbookExternalAiFunction, type WorkbookCell, type WorkbookCellResult, type WorkbookRange } from "@quirekit/workbook";
import { child, children, spreadNs } from "../opc/xml";
import { writeXlsxTextCell } from "./rich-text";
import { encodeXlsxText, insertXlsxText } from "./text";
import { prefixXlsxFormulaFunctions } from "./formula/prefix";

/**
 * @param document - Owning worksheet.
 * @param cell - Cell keeping its style and other unrelated source data.
 * @param input - Updated authored data, or null to clear.
 * @param result - Cached calculation at the written revision.
 * @param imageIndex - One-based native value metadata reference for an image cell.
 * @param array - Native range of a dynamic formula or one of its derived cache cells.
 */
export function writeCell(document: Document, cell: Element, input: WorkbookCell | null, result?: WorkbookCellResult, imageIndex?: number,
  array?: WorkbookRange): void {
  for (const part of children(cell)) {
    if (part.namespaceURI === spreadNs && ["v", "f", "is"].includes(part.localName ?? "")) cell.removeChild(part);
  }
  cell.removeAttribute("t");
  cell.removeAttribute("vm");
  cell.removeAttribute("cm");
  if (input === null) {
    if (array) writeCachedValue(document, cell, result);
    return;
  }
  if (input.kind === "image") {
    if (!imageIndex) throw new Error("XLSX 格内图片缺少原生索引。");
    cell.setAttribute("t", "e");
    cell.setAttribute("vm", String(imageIndex));
    insertXlsxText(document, cell, "v", "#VALUE!");
    return;
  }
  if (input.kind === "formula") {
    insertXlsxText(document, cell, "f", prefixXlsxFormulaFunctions(input.formula.slice(1)));
    if (array) {
      cell.setAttribute("cm", "1");
      const formula = child(cell, "f")!;
      formula.setAttribute("t", "array");
      formula.setAttribute("ref", formatWorkbookRange(array));
    }
    const cached = input.externalResult ?? (usesWorkbookExternalAiFunction(input.formula) ? undefined : result);
    writeCachedValue(document, cell, cached);
    return;
  }
  if (input.kind === "error") {
    writeCachedValue(document, cell, { status: "error", code: input.code });
    return;
  }
  const { value } = input;
  if (typeof value === "string") {
    cell.setAttribute("t", "inlineStr");
    const inline = document.createElementNS(spreadNs, "is");
    const extension = children(cell).find(item => item.localName === "extLst");
    cell.insertBefore(inline, extension ?? null);
    writeXlsxTextCell(inline, { ...input, value });
  } else {
    if (typeof value === "boolean") cell.setAttribute("t", "b");
    insertXlsxText(document, cell, "v", typeof value === "boolean" ? (value ? "1" : "0") : String(value));
  }
}

/** @param document - Owning worksheet. @param cell - Formula cell or derived output. @param result - Published native cache. */
function writeCachedValue(document: Document, cell: Element, result: WorkbookCellResult | undefined): void {
  if (result?.status === "error") {
    cell.setAttribute("t", "e");
    insertXlsxText(document, cell, "v", result.code);
  } else if (result?.status === "value" && result.value !== null) {
    if (typeof result.value === "string") cell.setAttribute("t", "str");
    if (typeof result.value === "boolean") cell.setAttribute("t", "b");
    insertXlsxText(document, cell, "v", typeof result.value === "boolean" ? (result.value ? "1" : "0")
      : typeof result.value === "string" ? encodeXlsxText(result.value) : String(result.value));
  }
}

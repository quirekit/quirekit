import type { Element } from "@xmldom/xmldom";
import { copyWorkbookExternalLinks, isWorkbookSpreadsheetErrorCode, parseWorkbookRange,
  workbookExternalCacheCells, workbookExternalLinkLimit, workbookExternalSheetLimit, type WorkbookExternalCell, type WorkbookExternalLink } from "@quirekit/workbook";
import { readRelationships, relationshipsPath } from "../opc/relationships";
import type { PackageRelationship } from "../opc/types";
import { child, children, parsePart, readIndex, relationshipNs, rootOf, spreadNs } from "../opc/xml";
import { readXlsxFormulaCache } from "../worksheet/formula/cache";
import { xlsxExternalFormulaCheck } from "./formulas";
import type { XlsxExternalLinkParts } from "./types";

/** @param name - Original OPC target. @param slot - One-based fallback identity. @returns Display label without a path or URL parameters. */
function sourceName(name: string, slot: number): string {
  const leaf = (name.split(/[?#]/u)[0] ?? "").split(/[/\\]/u).pop() ?? "";
  try {
    const decoded = decodeURIComponent(leaf);
    if (decoded && decoded.length <= 255 && !/[\u0000-\u001f/\\]/u.test(decoded)) return decoded;
  } catch { /* The source location stays in the retained native part. */ }
  return "来源工作簿 " + slot;
}

/** @param cell - Native external sheet cache record. @param row - Expected zero-based container row. @returns The typed, explicitly cached value. */
function readCell(cell: Element, row: number): WorkbookExternalCell {
  const address = cell.getAttribute("r");
  if (!address || !/^[A-Z]{1,3}[1-9]\d{0,6}$/u.test(address)) throw unsupported();
  const range = parseWorkbookRange("", address);
  if (range.startRow !== row || children(cell).some(node => node.localName !== "v") || children(cell, "v").length > 1) throw unsupported();
  const type = cell.getAttribute("t") || "n";
  if (!["n", "b", "e", "str"].includes(type)) throw unsupported();
  const value = child(cell, "v")?.textContent;
  if (type === "b" && !["0", "1", "false", "true"].includes(value ?? "")) throw unsupported();
  const result = type === "n" && !value ? { status: "value", value: null } as const : readXlsxFormulaCache(cell, []);
  if (result.status === "unavailable" || result.status === "error" && !isWorkbookSpreadsheetErrorCode(result.code)) throw unsupported();
  return { row, column: range.startColumn, result };
}

/**
 * @param parts - Original XLSX archive.
 * @param workbook - Workbook XML, which owns the one-based link ordinals.
 * @param relations - Validated relationships addressing parts within the package.
 * @param restrictions - File preservation reasons reported by the normal opener.
 * @returns The known native links and the formulas that may use those slots.
 */
export function readXlsxExternalLinks(parts: Readonly<Record<string, Uint8Array>>, workbook: Element,
  relations: ReadonlyMap<string, PackageRelationship>, restrictions: Set<string>) {
  const references = child(workbook, "externalReferences");
  if (!references) return undefined;
  try {
    const entries = children(references);
    if (!entries.length || entries.length > workbookExternalLinkLimit || entries.some(node => node.localName !== "externalReference")) throw unsupported();
    let sheetsRead = 0, cellsRead = 0;
    const ids = new Set<string>();
    const native: XlsxExternalLinkParts[] = [];
    const links = copyWorkbookExternalLinks(entries.map((entry, index): WorkbookExternalLink => {
      const id = entry.getAttributeNS(relationshipNs, "id");
      const relation = id ? relations.get(id) : undefined;
      if (!relation?.path || relation.type !== relationshipNs + "/externalLink" || ids.has(relation.id)) throw unsupported();
      ids.add(relation.id);
      const path = relation.path;
      const root = rootOf(parsePart(parts[path], path), spreadNs, "externalLink");
      const book = child(root, "externalBook");
      if (!book || children(root).length !== 1 || children(book).some(node =>
        node.localName !== "sheetNames" && node.localName !== "sheetDataSet"
        && !(node.localName === "definedNames" && children(node).length === 0))) throw unsupported();
      const relationshipPart = relationshipsPath(path);
      const external = readRelationships(parsePart(parts[relationshipPart], relationshipPart), path)
        .get(book.getAttributeNS(relationshipNs, "id") ?? "");
      if (!external || external.type !== relationshipNs + "/externalLinkPath" || external.path !== null) throw unsupported();
      native.push({ id: relation.id, path, targetId: external.id });
      const names = child(book, "sheetNames");
      const directory = names ? children(names) : [];
      if (children(book, "sheetNames").length !== 1 || children(book, "sheetDataSet").length > 1
        || directory.some(node => node.localName !== "sheetName")) throw unsupported();
      sheetsRead += directory.length;
      if (!directory.length || sheetsRead > workbookExternalSheetLimit) throw unsupported();
      const sheets = directory.map(node => ({ name: node.getAttribute("val") ?? "", cells: [] as WorkbookExternalCell[] }));
      const cache = child(book, "sheetDataSet");
      const listed = new Set<number>();
      for (const sheet of cache ? children(cache) : []) {
        const index = readIndex(sheet, "sheetId");
        if (sheet.localName !== "sheetData" || index === undefined || listed.has(index)) throw unsupported();
        const target = sheets[index];
        if (!target) throw unsupported();
        listed.add(index);
        for (const node of children(sheet)) {
          const row = readIndex(node, "r");
          if (node.localName !== "row" || row === undefined || row < 1) throw unsupported();
          for (const cell of children(node)) {
            if (cell.localName !== "cell" || ++cellsRead > workbookExternalCacheCells) throw unsupported();
            target.cells.push(readCell(cell, row - 1));
          }
        }
      }
      const slot = index + 1;
      return { slot, name: sourceName(external.element.getAttribute("Target") ?? "", slot), sheets };
    }));
    return { links, ids, native, supports: xlsxExternalFormulaCheck(links) };
  } catch {
    restrictions.add("暂未支持的外部工作簿部件");
    return undefined;
  }
}

/** @returns A reason to preserve the unhandled native external parts. */
function unsupported(): Error { return new Error("不支持的外部工作簿缓存。"); }

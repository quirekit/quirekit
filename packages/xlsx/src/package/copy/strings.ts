import type { Element } from "@xmldom/xmldom";
import { child, children, parsePart, rootOf, spreadNs, writePart } from "../../opc/xml";

/** @param worksheet - Target sheet with formula conversions applied. @param bytes - Source shared strings, when present.
 * @param path - Native part path. @returns Compacted shared strings, or omission if every cell stores its own text. */
export function isolateXlsxCopySharedStrings(worksheet: Element, bytes: Uint8Array | undefined, path: string): Uint8Array | undefined {
  const data = child(worksheet, "sheetData")!;
  const values = children(data, "row").flatMap(row => children(row, "c").filter(cell => cell.getAttribute("t") === "s"));
  if (!values.length) return undefined;
  const document = parsePart(bytes, path);
  const table = rootOf(document, spreadNs, "sst");
  const entries = children(table, "si");
  const positions = new Map<number, number>();
  // Rebuild the string table on first use, with no unused entries from omitted worksheets.
  for (const node of children(table)) table.removeChild(node);
  for (const cell of values) {
    const value = child(cell, "v");
    const index = Number(value?.textContent);
    const entry = entries[index];
    if (!value || !/^\d+$/u.test(value.textContent ?? "") || !entry) throw new Error("复制的工作表包含无效的共享字符串序号。");
    let position = positions.get(index);
    if (position === undefined) {
      position = positions.size;
      positions.set(index, position);
      table.appendChild(entry);
    }
    value.textContent = String(position);
  }
  table.setAttribute("count", String(values.length));
  table.setAttribute("uniqueCount", String(positions.size));
  return writePart(document);
}

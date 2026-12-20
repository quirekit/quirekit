import { workbookColumns } from "@quirekit/workbook";

const opening = /<row r="([1-9]\d{0,6})"(?: spans="1:([1-9]\d{0,4})")?>/y;

/** @param xml - XML with namespace and row bounds established by the worksheet parser.
 * @param start - First character of the opening tag. @param end - Offset after the closing tag.
 * @param row - Absolute zero-based row number.
 * @returns An exact reusable tag and the upper bound of its optional single span. */
export function plainRowHeader(xml: string, start: number, end: number, row: number) {
  if (!xml.startsWith("</row>", end - 6)) return;
  opening.lastIndex = start;
  const found = opening.exec(xml);
  if (!found || Number(found[1]) !== row + 1 || opening.lastIndex > end - 6) return;
  // Several rows may share one hint. Never allocate cells from it or replace the per-cell address checks.
  const limit = found[2] === undefined ? workbookColumns : Number(found[2]);
  if (limit <= workbookColumns) return { tag: found[0], limit };
}

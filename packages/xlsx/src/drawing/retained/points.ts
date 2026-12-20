import { workbookColumns, type WorkbookStoredCell } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { child, children } from "../../opc/xml";
import { chartCache } from "../cache";
import { chartNamespace, drawingMainNamespace } from "../namespaces";
import { readChartRange } from "../sources";

// Only model references whose full dependency set can be resolved on the locked worksheet.
const supported = new Set([
  "chartSpace", "chart", "autoTitleDeleted", "plotArea", "layout", "barChart", "lineChart", "pieChart", "grouping", "barDir",
  "varyColors", "ser", "idx", "order", "tx", "strRef", "numRef", "f", "cat", "val", "spPr", "marker", "symbol", "gapWidth",
  "firstSliceAng", "axId", "catAx", "valAx", "scaling", "orientation", "delete", "axPos", "majorTickMark", "minorTickMark",
  "tickLblPos", "crossAx", "crosses", "auto", "lblAlgn", "lblOffset", "majorGridlines", "numFmt", "crossBetween",
  "legend", "legendPos", "overlay", "plotVisOnly", "dispBlanksAs", "showDLblsOverMax", "strCache", "numCache",
  "formatCode", "ptCount", "pt", "v"
]);

/** @param root - Detached chart space. @returns All dependency nodes if every element has known semantics. */
function formulas(root: Element) {
  const references = new Set<Element>();
  const pending = [root];
  let visited = 0;
  while (pending.length) {
    const node = pending.pop()!;
    const name = node.localName ?? "";
    if (++visited > 16384 || (node.namespaceURI === drawingMainNamespace
      ? !["ln", "prstDash"].includes(name) : node.namespaceURI !== chartNamespace || !supported.has(name))) return;
    if (name === "f") references.add(node);
    pending.push(...children(node));
  }
  return references;
}

/** @param holder - A series reference in the detached preview tree. @param values - Verified local literals.
 * @returns Whether the existing cache agrees with the inputs, or a missing preview cache could be filled. */
function materialize(holder: Element, values: readonly string[]): boolean {
  const ref = children(holder)[0]!;
  const numbers = ref.localName === "numRef";
  if (children(ref).length !== 1) {
    const cached = chartCache(holder);
    return children(ref).length === 2 && cached?.length === values.length && cached.every((value, index) => value === values[index]);
  }
  // This DOM is discarded immediately after preview projection. No new points are written into the source archive.
  const document = ref.ownerDocument!;
  const cache = document.createElementNS(chartNamespace, numbers ? "numCache" : "strCache");
  ref.appendChild(cache);
  for (const [index, value] of values.entries()) {
    const point = document.createElementNS(chartNamespace, "pt");
    point.setAttribute("idx", String(index));
    const data = document.createElementNS(chartNamespace, "v");
    data.appendChild(document.createTextNode(value));
    point.appendChild(data);
    cache.appendChild(point);
  }
  return true;
}

/** @param root - Detached native chart markup. @param sheetId - Only permitted source and owner.
 * @param sheets - Native names mapped to stable identities. @param cells - Worksheet literals.
 * @returns Whether the chart can be projected without access to any mutable cell. */
export function resolveProtectedChart(root: Element, sheetId: string, sheets: ReadonlyMap<string, string>, cells: readonly WorkbookStoredCell[]): boolean {
  const refs = formulas(root);
  const chart = child(root, "chart"), area = chart && child(chart, "plotArea");
  const plots = area && children(area).filter(item => item.localName?.endsWith("Chart"));
  if (!refs?.size || plots?.length !== 1 || cells.length > 32768) return false;
  const plot = plots[0]!, series = children(plot, "ser");
  if (!series.length || series.length > (plot.localName === "pieChart" ? 1 : 16)) return false;
  const points = new Map<number, string | number>();
  for (const { row, column, input } of cells) {
    if (input.kind !== "value" || typeof input.value !== "string" && typeof input.value !== "number") return false;
    points.set(row * workbookColumns + column, input.value);
  }
  let remaining = 4096, characters = 262144;
  for (const line of series) {
    let count: number | undefined;
    for (const role of ["val", "cat", "tx"] as const) {
      const holders = children(line, role);
      if (!holders.length && role !== "val") continue;
      const holder = holders[0];
      if (holders.length !== 1 || !holder || children(holder).length !== 1) return false;
      const ref = children(holder)[0]!;
      if (role === "tx" && ref.localName === "v") continue;
      if (ref.localName !== "numRef" && (ref.localName !== "strRef" || role === "val")) return false;
      const formula = child(ref, "f");
      if (!formula || !formula.textContent?.includes("!") || !refs.delete(formula)) return false;
      const range = readChartRange(formula.textContent, sheetId, sheets);
      if (!range || range.sheetId !== sheetId) return false;
      const rows = range.endRow - range.startRow + 1, columns = range.endColumn - range.startColumn + 1;
      const length = rows * columns;
      if (Math.min(rows, columns) !== 1 || (remaining -= length) < 0 || (role === "tx" ? length !== 1 : count && count !== length)) return false;
      count ??= length;
      const values: string[] = [];
      for (let index = 0; index < length; index++) {
        const key = (range.startRow + (rows === 1 ? 0 : index)) * workbookColumns + range.startColumn + (columns === 1 ? 0 : index);
        const value = points.get(key);
        if (value === undefined || role === "val" && typeof value !== "number" || (characters -= String(value).length) < 0) return false;
        values.push(String(value));
      }
      if (!materialize(holder, values)) return false;
    }
  }
  return refs.size === 0;
}

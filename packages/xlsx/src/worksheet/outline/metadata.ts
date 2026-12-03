import { workbookAxisLength, workbookOutlineHidden, workbookOutlineKey, workbookOutlineSpanAt, type WorkbookAxisSpan, type WorkbookDimensionAxis } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { child, children, spreadNs } from "../../opc/xml";
import { xlsxNativeFoldCandidates, xlsxOutlineMarker } from "./native";
import type { XlsxNativeOutlineAxis, XlsxOutlineAxisMetadata } from "./types";

const namespace = "urn:quirekit:spreadsheet:outline-attribution:1";

/** @param element - Worksheet extension entry. @returns Whether it contains worksheet outline attribution. */
export function isXlsxOutlineMetadata(element: Element): boolean {
  return element.localName === "ext" && element.getAttribute("uri") === namespace
    && child(element, "outline")?.namespaceURI === namespace;
}

/** @param root - Source worksheet. @param axis - Grouped axis. @param native - Parsed standard worksheet attributes.
 * @returns Additional attribution only when its folds and manually hidden spans agree with the native outline. */
export function readXlsxOutlineMetadata(root: Element, axis: WorkbookDimensionAxis, native: XlsxNativeOutlineAxis): XlsxOutlineAxisMetadata | undefined {
  const ext = child(root, "extLst");
  const record = ext && children(ext).find(isXlsxOutlineMetadata);
  const payload = record && child(record, "outline");
  const data = payload && child(payload, axis);
  if (!data || data.namespaceURI !== namespace) return;
  const serialized = data.getAttribute("folds") ?? "";
  const requested = new Set(serialized ? serialized.split(" ") : []);
  const folds = xlsxNativeFoldCandidates(axis, native).filter(group => requested.delete(workbookOutlineKey(group)));
  if (requested.size || new Set(folds.map(group => xlsxOutlineMarker(axis, native.summaryBefore, group))).size !== native.markers.size) return;
  const folded = workbookOutlineHidden({ summaryBefore: native.summaryBefore, levels: native.levels, collapsed: folds });
  const manual: WorkbookAxisSpan[] = [];
  const ranges = data.getAttribute("manual");
  for (const value of ranges ? ranges.split(" ") : []) {
    const bounds = /^(\d+)(?:-(\d+))?$/u.exec(value);
    if (!bounds) return;
    const first = Number(bounds[1]), last = Number(bounds[2] ?? bounds[1]);
    if (first <= (manual.at(-1)?.last ?? -1) || last < first || last >= workbookAxisLength(axis)
      || (workbookOutlineSpanAt(folded, first)?.last ?? -1) < last) return;
    manual.push({ first, last });
  }
  return { folds, manual };
}

/** @param root - Mutable worksheet. @param axes - Information lost when using only native attributes. */
export function writeXlsxOutlineMetadata(root: Element, axes: Partial<Record<WorkbookDimensionAxis, XlsxOutlineAxisMetadata | undefined>>): void {
  let extensions = child(root, "extLst");
  const earlier = extensions && children(extensions).find(isXlsxOutlineMetadata);
  if (earlier) extensions!.removeChild(earlier);
  if (!axes.row && !axes.column) {
    if (extensions && !children(extensions).length) root.removeChild(extensions);
    return;
  }
  const document = root.ownerDocument!;
  if (!extensions) {
    extensions = document.createElementNS(spreadNs, "extLst");
    root.appendChild(extensions);
  }
  const entry = document.createElementNS(spreadNs, "ext");
  entry.setAttribute("uri", namespace);
  const payload = document.createElementNS(namespace, "qko:outline");
  for (const axis of ["row", "column"] as const) {
    const data = axes[axis];
    if (!data) continue;
    const node = document.createElementNS(namespace, `qko:${axis}`);
    node.setAttribute("folds", data.folds.map(workbookOutlineKey).join(" "));
    node.setAttribute("manual", data.manual.map(({ first, last }) => first === last ? String(first) : `${first}-${last}`).join(" "));
    payload.appendChild(node);
  }
  entry.appendChild(payload);
  extensions.appendChild(entry);
}

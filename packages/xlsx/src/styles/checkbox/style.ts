import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, readIndex, spreadNs } from "../../opc/xml";

/** Native namespace for XF complement references and feature property bags. */
export const featurePropertyNs = "http://schemas.microsoft.com/office/spreadsheetml/2022/featurepropertybag";
const complementUri = "{C7286773-470A-42A8-94C5-96B5CB345126}";

/** @param xf - Native cell or inherited style record. @returns References owned by the XF complement extension. */
function complementRecords(xf: Element): Element[] {
  const list = child(xf, "extLst");
  return list ? children(list, "ext").filter(node => node.getAttribute("uri")?.toUpperCase() === complementUri) : [];
}

/** @param xf - Native style record. @returns The mapped complement index, null if absent, or undefined if ambiguous. */
export function readXlsxComplement(xf: Element): number | null | undefined {
  const records = complementRecords(xf);
  if (!records.length) return null;
  const [record] = records;
  if (records.length !== 1 || record?.namespaceURI !== spreadNs || !hasKnownAttributes(record, ["uri"])
    || !hasKnownChildren(record, ["xfComplement"], featurePropertyNs)) return undefined;
  const reference = child(record, "xfComplement");
  return reference && hasKnownAttributes(reference, ["i"]) && !children(reference).length ? readIndex(reference, "i") : undefined;
}

/** @param xf - Independent clone of a native cell style. @param complement - Mapper index of the checkbox, or null to remove it. */
export function writeXlsxComplement(xf: Element, complement: number | null): void {
  let list = child(xf, "extLst");
  if (list) for (const record of complementRecords(xf)) list.removeChild(record);
  if (complement === null) {
    if (list && !children(list).length) xf.removeChild(list);
    return;
  }
  const document = xf.ownerDocument!;
  if (!list) {
    list = document.createElementNS(spreadNs, "extLst");
    xf.appendChild(list);
  }
  const record = document.createElementNS(spreadNs, "ext");
  record.setAttribute("uri", complementUri);
  const reference = document.createElementNS(featurePropertyNs, "xfpb:xfComplement");
  reference.setAttribute("i", String(complement));
  record.appendChild(reference);
  list.appendChild(record);
}

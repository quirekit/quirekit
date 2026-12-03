import type { Attr, Element } from "@xmldom/xmldom";

export const xlsxFilterUidNs = "http://schemas.microsoft.com/office/spreadsheetml/2014/revision";
export const xlsxTableColumnUidNs = "http://schemas.microsoft.com/office/spreadsheetml/2016/revision3";
const mc = "http://schemas.openxmlformats.org/markup-compatibility/2006";
const guid = /^\{([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\}$/iu;

/** @param value - Native braced GUID. @returns Identity in the workbook's lower-case form. */
export function readXlsxRevisionGuid(value?: string | null): string | undefined {
  return value && guid.exec(value)?.[1]?.toLowerCase() || undefined;
}

/** @param attribute - Native revision metadata. @param namespace - UID namespace admitted for this node.
 * @returns Whether the attribute is a passive identifier or its markup compatibility declaration. */
export function isXlsxRevisionAttribute(attribute: Attr, namespace: string): boolean {
  if (attribute.namespaceURI === namespace && attribute.localName === "uid") return readXlsxRevisionGuid(attribute.value) !== undefined;
  return attribute.namespaceURI === mc && attribute.localName === "Ignorable"
    && attribute.value.trim().split(/\s+/u).every(prefix => {
      const scope = attribute.ownerElement?.lookupNamespaceURI(prefix);
      return scope === xlsxFilterUidNs || scope === xlsxTableColumnUidNs;
    });
}

/** @param source - Previous filter element. @param target - Replacement filter preserving the same native owner. */
export function preserveXlsxFilterUid(source: Element | undefined, target: Element): void {
  const attribute = source?.getAttributeNodeNS(xlsxFilterUidNs, "uid");
  if (attribute && readXlsxRevisionGuid(attribute.value)) target.setAttributeNS(xlsxFilterUidNs, attribute.name, attribute.value);
}

import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { child, children, readIndex, spreadNs } from "../opc/xml";
import type { XlsxDynamicArrayMetadata } from "./types";

const name = "XLDAPR";
const extensionId = "{bdbb8cdc-fa1e-496e-a857-3c3f30c029c3}";
const namespace = "http://schemas.microsoft.com/office/spreadsheetml/2017/dynamicarray";

/** Known flags on a native metadata type. */
export const xlsxMetadataFlags = ["name", "minSupportedVersion", "ghostRow", "ghostCol", "edit", "delete", "copy", "pasteAll", "pasteValues",
  "pasteFormats", "pasteComments", "pasteDataValidation", "pasteBorders", "pasteColWidths", "pasteNumberFormats",
  "merge", "splitFirst", "splitAll", "rowColShift", "clearAll", "clearFormats", "clearContents", "clearComments", "assign", "coerce", "cellMeta"];

/** @param owner - Repeated metadata elements. @param localName - Modeled child name. @returns Records in their native order. */
function records(owner: Element, localName: string): Element[] | undefined {
  const entries = children(owner);
  if (entries.some(entry => entry.namespaceURI !== spreadNs || entry.localName !== localName)
    || owner.hasAttribute("count") && readIndex(owner, "count") !== entries.length) return;
  return entries;
}

/** @param block - A futureMetadata record. @returns Whether its only extension enables dynamic arrays. */
function isDynamicArrayRecord(block: Element): boolean {
  const extensions = child(block, "extLst"), extension = extensions && child(extensions, "ext");
  const properties = extension && child(extension, "dynamicArrayProperties");
  return Boolean(properties && extension && extensions && hasKnownAttributes(block, []) && hasKnownChildren(block, ["extLst"])
    && hasKnownAttributes(extensions, []) && hasKnownChildren(extensions, ["ext"])
    && hasKnownAttributes(extension, ["uri"]) && extension.getAttribute("uri")?.toLowerCase() === extensionId
    && hasKnownChildren(extension, ["dynamicArrayProperties"], spreadNs, { dynamicArrayProperties: namespace })
    && hasKnownAttributes(properties, ["fDynamic", "fCollapsed"]) && hasKnownChildren(properties, [])
    && /^(?:1|true)$/u.test(properties.getAttribute("fDynamic") ?? "")
    && /^(?:0|false)?$/u.test(properties.getAttribute("fCollapsed") ?? ""));
}

/** @param root - Native worksheet metadata root. @returns Writable dynamic records and their one-based cell indexes. */
export function readXlsxDynamicArrayMetadata(root: Element): XlsxDynamicArrayMetadata | undefined {
  const types = child(root, "metadataTypes"), cells = child(root, "cellMetadata");
  const futures = children(root, "futureMetadata").filter(node => node.namespaceURI === spreadNs && node.getAttribute("name") === name);
  const future = futures.length === 1 ? futures[0] : undefined;
  if (!types || !future || !cells || !hasKnownAttributes(root, [])
    || !hasKnownAttributes(types, ["count"]) || !hasKnownAttributes(future, ["count", "name"]) || !hasKnownAttributes(cells, ["count"])) return;
  const typeList = records(types, "metadataType");
  const arrayTypes = typeList?.filter(type => type.getAttribute("name") === name);
  const type = arrayTypes?.length === 1 ? arrayTypes[0] : undefined;
  if (!type || !hasKnownAttributes(type, xlsxMetadataFlags) || !hasKnownChildren(type, [])
    || !/^(?:1|true)$/u.test(type.getAttribute("cellMeta") ?? "")) return;
  const blocks = records(future, "bk");
  if (!blocks?.length || !blocks.every(isDynamicArrayRecord)) return;
  const typeIndex = typeList!.indexOf(type) + 1;
  const cellBlocks = records(cells, "bk");
  if (!cellBlocks?.length) return;
  const indexes = new Set<number>();
  for (const [index, block] of cellBlocks.entries()) {
    const record = child(block, "rc");
    const value = record && readIndex(record, "v");
    if (!record || !hasKnownAttributes(block, []) || !hasKnownChildren(block, ["rc"])
      || !hasKnownAttributes(record, ["t", "v"]) || !hasKnownChildren(record, [])
      || readIndex(record, "t") !== typeIndex || typeof value !== "number" || !blocks[value]) return;
    indexes.add(index + 1);
  }
  return { indexes, exclusive: typeList!.length === 1 && hasKnownChildren(root, ["metadataTypes", "futureMetadata", "cellMetadata"]) };
}

/** @param root - Empty metadata or the image writer's modeled metadata. Appends a one-based record shared by all dynamic formula sources. */
export function appendXlsxDynamicArrayMetadata(root: Element): void {
  const document = root.ownerDocument!;
  const existing = child(root, "metadataTypes");
  const types = existing ?? document.createElementNS(spreadNs, "metadataTypes");
  const typeIndex = children(types).length + 1;
  types.setAttribute("count", String(typeIndex));
  if (!existing) root.insertBefore(types, root.firstChild);
  const type = document.createElementNS(spreadNs, "metadataType");
  type.setAttribute("name", name);
  type.setAttribute("minSupportedVersion", "120000");
  for (const flag of ["copy", "pasteAll", "pasteValues", "merge", "splitFirst", "rowColShift", "clearFormats", "clearComments", "assign", "coerce", "cellMeta"]) {
    type.setAttribute(flag, "1");
  }
  types.appendChild(type);
  const future = document.createElementNS(spreadNs, "futureMetadata");
  future.setAttribute("name", name);
  future.setAttribute("count", "1");
  const block = document.createElementNS(spreadNs, "bk");
  const extensions = document.createElementNS(spreadNs, "extLst");
  const extension = document.createElementNS(spreadNs, "ext");
  extension.setAttribute("uri", extensionId);
  const properties = document.createElementNS(namespace, "xda:dynamicArrayProperties");
  properties.setAttribute("fDynamic", "1");
  properties.setAttribute("fCollapsed", "0");
  extension.appendChild(properties);
  extensions.appendChild(extension);
  block.appendChild(extensions);
  future.appendChild(block);
  const valueMetadata = child(root, "valueMetadata");
  root.insertBefore(future, valueMetadata ?? null);
  const cells = document.createElementNS(spreadNs, "cellMetadata");
  cells.setAttribute("count", "1");
  const entry = document.createElementNS(spreadNs, "bk");
  const record = document.createElementNS(spreadNs, "rc");
  record.setAttribute("t", String(typeIndex));
  record.setAttribute("v", "0");
  entry.appendChild(record);
  cells.appendChild(entry);
  root.insertBefore(cells, valueMetadata ?? null);
}

import type { Element } from "@xmldom/xmldom";
import { validate as validateUuid } from "uuid";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { child, children } from "../opc/xml";
import { creationIdExtension, creationIdNamespace, drawingMainNamespace } from "./namespaces";

/** @param props - Nonvisual object metadata. @param attributes - Attributes represented by the workbook.
 * @param understood - Another extension consumed by the caller.
 * @returns Its portable creation ID, undefined for native objects without one, or null if data would be lost. */
export function drawingCreationId(props: Element, attributes: readonly string[], understood?: Element): string | undefined | null {
  if (!hasKnownAttributes(props, attributes) || !hasKnownChildren(props, ["extLst"], drawingMainNamespace)) return null;
  const list = child(props, "extLst");
  if (!list) return undefined;
  const entries = children(list);
  if (entries.length !== (understood ? 2 : 1) || understood && !entries.includes(understood)
    || entries.some(entry => entry.localName !== "ext" || entry.namespaceURI !== drawingMainNamespace)) return null;
  const ext = entries.find(entry => entry !== understood);
  const value = ext && child(ext, "creationId");
  const text = value?.getAttribute("id")?.replace(/^\{|\}$/gu, "");
  if (!ext || !value || ext.getAttribute("uri") !== creationIdExtension
    || !hasKnownAttributes(list, [])
    || !hasKnownChildren(ext, ["creationId"], creationIdNamespace) || !hasKnownAttributes(ext, ["uri"])
    || !hasKnownChildren(value, []) || !hasKnownAttributes(value, ["id"])
    || !text || !validateUuid(text)) return null;
  return text.toLowerCase();
}

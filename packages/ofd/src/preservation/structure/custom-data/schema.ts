import { resolveSourceLocation } from "../../archive";
import { OFDSourceError } from "../../error";
import { parseSourceXml } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import { freeCustomPath } from "./xml";

/**
 * Stores explicitly supplied Schema bytes in a new part when their contents differ. Old parts may be shared.
 * @param entries - Transaction-owned package entries.
 * @param listPath - Location of the custom tag list.
 * @param schema - The optional existing SchemaLoc element.
 * @param value - XSD bytes, null to clear, or undefined to leave the reference as written.
 * @returns The replacement path, null to remove a reference, or undefined if it stays.
 */
export function writeCustomSchema(
  entries: Map<string, Uint8Array>, listPath: string, schema: SourceElement | undefined, value: Uint8Array | null | undefined
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return schema ? null : undefined;
  if (!(value instanceof Uint8Array)) throw new OFDSourceError("自定义标引的 Schema 必须是 XSD 字节。");
  const before = schema?.text.trim();
  const previous = before ? entries.get(resolveSourceLocation(listPath, before)) : undefined;
  if (previous?.length === value.length && previous.every((byte, index) => byte === value[index])) return undefined;

  const part = freeCustomPath(entries, listPath.slice(0, listPath.lastIndexOf("/") + 1) + "Schema", "xsd");
  const data = new Uint8Array(value);
  const xml = parseSourceXml(data, part);
  if (xml.root.namespace !== "http://www.w3.org/2001/XMLSchema" || xml.root.localName !== "schema") {
    throw new OFDSourceError("自定义标引的 Schema 缺少 XSD 根元素。");
  }
  entries.set(part, data);
  return part;
}

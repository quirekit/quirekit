import type { PackageRelationship } from "../../../opc/types";
import { hasKnownAttributes } from "../../../opc/shape";
import { children, parsePart, readIndex, relationshipNs, spreadNs } from "../../../opc/xml";
import type { XlsxListOptions } from "./types";

const namespace = "http://www.wps.cn/et/2023/dataValidationExt";

/** @param parts - Retained package bytes. @param relationships - Workbook-owned parts.
 * @returns Understood WPS list settings by the ID used on native validation entries. */
export function readXlsxWpsListOptions(parts: Readonly<Record<string, Uint8Array>>,
  relationships: ReadonlyMap<string, PackageRelationship>): ReadonlyMap<string, XlsxListOptions> {
  const options = new Map<string, XlsxListOptions>();
  for (const { type, path } of relationships.values()) {
    if (type !== relationshipNs + "/customXml" || !path) continue;
    try {
      const root = parsePart(parts[path], path).documentElement;
      if (root?.namespaceURI !== namespace || root.localName !== "dvExts" || !hasKnownAttributes(root, [])) continue;
      const records = new Map<string, XlsxListOptions>();
      for (const record of children(root)) {
        const id = record.getAttribute("uuid")?.toLowerCase();
        const [list, ...extra] = children(record);
        if (record.namespaceURI !== namespace || record.localName !== "dvExt" || !hasKnownAttributes(record, ["uuid"])
          || !id || !/^\{[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\}$/u.test(id) || list?.namespaceURI !== namespace
          || list.localName !== "list" || extra.length || !hasKnownAttributes(list, ["multiSupport", "colorSupport"])) {
          throw new Error("Unknown WPS list settings.");
        }
        if (options.has(id) || records.has(id)) return new Map();
        const multiple = list.getAttribute("multiSupport"), colored = list.getAttribute("colorSupport");
        if (![null, "0", "1"].includes(multiple) || ![null, "0", "1"].includes(colored)) throw new Error("Unknown WPS list flags.");
        const colors: (string | null)[] = [];
        for (const item of children(list)) {
          const index = readIndex(item, "index");
          const [color, ...other] = children(item);
          const rgb = color?.getAttributeNS(spreadNs, "rgb");
          if (colored !== "1" || item.namespaceURI !== namespace || item.localName !== "item" || !hasKnownAttributes(item, ["index"])
            || index === undefined || index >= 255 || colors[index] || color?.namespaceURI !== namespace || color.localName !== "color"
            || children(color).length || other.length || !rgb || !/^FF[\da-f]{6}$/iu.test(rgb)
            || Array.from(color.attributes).some(attr => attr.namespaceURI !== "http://www.w3.org/2000/xmlns/"
              && (attr.namespaceURI !== spreadNs || attr.localName !== "rgb"))) throw new Error("Unknown WPS list color.");
          while (colors.length <= index) colors.push(null);
          colors[index] = "#" + rgb.slice(2);
        }
        records.set(id, { ...(multiple === "1" && { multiple: true }), ...(colored === "1" && { optionColors: colors }) });
      }
      for (const [id, settings] of records) options.set(id, settings);
    } catch {
      // The package's original-part restriction preserves unrecognized vendor metadata.
    }
  }
  return options;
}

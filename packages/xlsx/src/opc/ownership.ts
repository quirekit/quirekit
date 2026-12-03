import { readRelationships } from "./relationships";
import { children, contentTypeNs, parsePart, rootOf } from "./xml";

/** @param parts - Original ZIP members. @param owners - Allowed part owners by target URI.
 * @param types - Expected content type for each target. */
export function verifyXlsxPartOwnership(parts: Readonly<Record<string, Uint8Array>>,
  owners: ReadonlyMap<string, ReadonlySet<string>>, types: ReadonlyMap<string, string>): void {
  const manifest = rootOf(parsePart(parts["[Content_Types].xml"], "[Content_Types].xml"), contentTypeNs, "Types");
  const defaults = new Map(children(manifest, "Default").map(node => [node.getAttribute("Extension")?.toLowerCase(), node.getAttribute("ContentType")]));
  const checkedTypes = new Set<string>();
  for (const entry of children(manifest, "Override")) {
    const name = (entry.getAttribute("PartName") ?? "").slice(1);
    if (!types.has(name)) continue;
    if (checkedTypes.has(name) || types.get(name) !== entry.getAttribute("ContentType")) throw new Error("XLSX 部件类型不一致。");
    checkedTypes.add(name);
  }
  for (const [path, type] of types) {
    if (!checkedTypes.has(path) && defaults.get(path.split(".").at(-1)?.toLowerCase()) !== type) {
      throw new Error("XLSX 部件缺少对应的内容类型。");
    }
  }
  const folded = new Set([...owners.keys()].map(path => path.toLowerCase()));
  const seen = new Map<string, Set<string>>();
  for (const [path, data] of Object.entries(parts)) {
    if (folded.has(path.toLowerCase()) && !owners.has(path)) throw new Error("XLSX 部件路径存在大小写冲突。");
    const relationshipPart = /^(.*)_rels\/([^/]*)\.rels$/u.exec(path);
    if (!relationshipPart) continue;
    const owner = relationshipPart[1]! + relationshipPart[2]!;
    for (const link of readRelationships(parsePart(data, path), owner).values()) {
      if (!link.path || !folded.has(link.path.toLowerCase())) continue;
      const used = seen.get(link.path) ?? new Set<string>();
      if (!owners.get(link.path)?.has(owner) || used.has(owner)) throw new Error("XLSX 部件与其他关系共用。");
      used.add(owner);
      seen.set(link.path, used);
    }
  }
  for (const [path, expected] of owners) {
    if (seen.get(path)?.size !== expected.size) throw new Error("XLSX 部件关系不完整。");
  }
}

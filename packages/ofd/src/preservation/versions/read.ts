import { copySourceArchive, readSourceArchive, resolveSourceLocation } from "../archive";
import { OFDSourceError } from "../error";
import type { OFDSourceOptions } from "../types";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import type { OFDSourceVersion } from "./types";

/**
 * Discovers all declared versions before selecting one, even when there is no default.
 * @param bytes - Complete OFD package.
 * @param limits - ZIP admission limits.
 * @returns Frozen descriptors in DocBody and Version declaration order.
 */
export function listOFDVersions(bytes: Uint8Array, limits: Omit<OFDSourceOptions, "versionId"> = {}): readonly OFDSourceVersion[] {
  const entries = readSourceArchive(copySourceArchive(bytes, limits), limits);
  const entry = entries.get("OFD.xml");
  if (!entry) throw new OFDSourceError("Missing OFD entry: OFD.xml");
  const root = parseSourceXml(entry, "OFD.xml").root;
  const bodies = sourceChildren(root, "DocBody");
  if (root.namespace !== ofdNamespace || root.localName !== "OFD" || !bodies.length) {
    throw new OFDSourceError("Invalid OFD.xml document entry.");
  }
  return readSourceVersions(bodies, entries);
}

/**
 * Read the index once. Version IDs are scoped to OFD.xml, indices to each document,
 * and File IDs to their own descriptor. An index never determines a default.
 * @param bodies - Ordered document bodies in the original entry.
 * @param entries - Admitted package entries.
 * @returns Immutable version catalog.
 */
export function readSourceVersions(bodies: readonly SourceElement[], entries: ReadonlyMap<string, Uint8Array>): readonly OFDSourceVersion[] {
  const versions: OFDSourceVersion[] = [], ids = new Set<string>(), descriptors = new Set<string>();
  for (const [bodyIndex, body] of bodies.entries()) {
    const list = sourceChild(body, "Versions");
    if (!list) continue;
    if (!list.children.length) throw new OFDSourceError("版本列表为空。");
    const indices = new Set<number>();
    for (const item of list.children) {
      const id = item.attributes.get("ID")?.value.trim(), raw = item.attributes.get("Index")?.value.trim();
      const index = Number(raw), flag = item.attributes.get("Current")?.value.trim() ?? "false";
      const location = item.attributes.get("BaseLoc")?.value.trim();
      if (item.namespace !== ofdNamespace || item.localName !== "Version" || !id || ids.has(id) || !location
        || !raw || !/^[+-]?\d+$/u.test(raw) || index < -2147483648 || index > 2147483647 || indices.has(index)
        || !["true", "1", "false", "0"].includes(flag)) {
        throw new OFDSourceError("版本标识、序号、默认标志或位置无效。");
      }
      ids.add(id);
      indices.add(index);
      const path = resolveSourceLocation("OFD.xml", location), data = entries.get(path);
      if (!data || descriptors.has(path)) throw new OFDSourceError("版本描述文件缺失或重复：" + path);
      descriptors.add(path);
      const root = parseSourceXml(data, path).root;
      versions.push(Object.freeze({ bodyIndex, id, index, current: flag === "true" || flag === "1", path,
        ...readDescriptor(root, id, path, entries) }));
    }
  }
  return Object.freeze(versions);
}

/**
 * Resolve locations from DocVersion, never from OFD.xml or another version.
 * @param root - Parsed descriptor.
 * @param id - Expected version identifier.
 * @param path - Location of this descriptor.
 * @param entries - Admitted package members.
 * @returns Descriptor metadata and validated inventory.
 */
function readDescriptor(root: SourceElement, id: string, path: string, entries: ReadonlyMap<string, Uint8Array>) {
  const doc = sourceChild(root, "DocRoot"), members = sourceChild(root, "FileList");
  if (root.localName !== "DocVersion" || root.namespace !== ofdNamespace || root.attributes.get("ID")?.value.trim() !== id
    || !doc || !members || !members.children.length) throw new OFDSourceError("版本描述与入口不一致：" + path);
  const documentPath = resolveSourceLocation(path, doc.text.trim());
  const names = new Set<string>(), ids = new Set([id]);
  const files = members.children.map(member => {
    const fileId = member.attributes.get("ID")?.value.trim(), target = resolveSourceLocation(path, member.text.trim());
    if (member.namespace !== ofdNamespace || member.localName !== "File" || !fileId || ids.has(fileId)
      || !entries.has(target) || names.has(target) || target === "OFD.xml" || target === path) {
      throw new OFDSourceError("版本清单含缺失、重复或无效的文件：" + path);
    }
    names.add(target);
    ids.add(fileId);
    return Object.freeze({ id: fileId, path: target });
  });
  if (!names.has(documentPath)) throw new OFDSourceError("版本清单中缺少文档入口：" + path);
  const formatVersion = root.attributes.get("Version")?.value, name = root.attributes.get("Name")?.value;
  const creationDate = root.attributes.get("CreationDate")?.value;
  return { documentPath, files: Object.freeze(files), ...(formatVersion !== undefined && { formatVersion }),
    ...(name !== undefined && { name }), ...(creationDate !== undefined && { creationDate }) };
}

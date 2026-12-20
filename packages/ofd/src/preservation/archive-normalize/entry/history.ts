import { readSourceArchive, resolveSourceLocation, writeSourceArchive } from "../../archive";
import { inspectArchiveParts } from "../../archive-check/references";
import { readSourceBase } from "../../model/read";
import { escapeAnnotationText } from "../../structure/annotations/write";
import { applySourceEdits } from "../../xml/edits";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../../xml/parse";
import { archiveEnvelopeBlockers } from "../admission";

const encoder = new TextEncoder();

/**
 * Separate the current root from the complete revision inventories in tables 70 and 71.
 * Directly shared files may be restored only if they survived normalization byte for byte.
 * @param input - Original, single-document, unencrypted package.
 * @returns Independent check inputs and a reassembler bound to these exact bytes.
 */
export function readOFDArchiveHistory(input: Uint8Array) {
  const files = readSourceArchive(input, {}), base = readSourceBase(input, files);
  const entry = base.xml.get("OFD.xml")!, bodies = sourceChildren(entry.root, "DocBody"), body = bodies[0]!;
  const roots = sourceChildren(body, "DocRoot"), versions = sourceChildren(body, "Versions"), list = versions[0];
  if (archiveEnvelopeBlockers(files).length || base.signatureStatus !== "absent" || bodies.length !== 1
    || roots.length !== 1 || versions.length !== 1 || !list || !list.children.length || list.children.length > 256
    || sourceChild(body, "Signatures")) throw new Error("版本入口不完整、受保护或不能独立核验。");
  const remove = { start: list.outerStart, end: list.outerEnd, value: "" };
  const current = new Map(files);
  current.set("OFD.xml", encoder.encode(applySourceEdits(entry.text, [remove])));
  const protectedFiles = new Map<string, Uint8Array>(), ids = new Set<string>(), indices = new Set<number>();
  const snapshots: { id: string; bytes: Uint8Array; names: Set<string> }[] = [];
  let active = 0, budget = 0;
  for (const item of list.children) {
    const id = item.attributes.get("ID")?.value, index = Number(item.attributes.get("Index")?.value);
    const location = item.attributes.get("BaseLoc")?.value, flag = item.attributes.get("Current")?.value;
    if (item.localName !== "Version" || item.namespace !== ofdNamespace || !id || ids.has(id) || !location
      || !Number.isInteger(index) || indices.has(index)) throw new Error("版本标识、序号或位置无效。");
    ids.add(id);
    indices.add(index);
    if ((flag === "true" || flag === "1") && ++active > 1) throw new Error("多个版本同时声明为当前版本。");
    const path = resolveSourceLocation("OFD.xml", location);
    const data = files.get(path);
    if (!data) throw new Error("缺少版本描述文件 " + path);
    protectedFiles.set(path, data);
    const root = parseSourceXml(data, path).root;
    const doc = sourceChild(root, "DocRoot"), members = sourceChild(root, "FileList");
    if (root.localName !== "DocVersion" || root.namespace !== ofdNamespace || root.attributes.get("ID")?.value !== id
      || !doc || !members) throw new Error("版本描述与入口不一致。");
    const document = resolveSourceLocation(path, doc.text.trim()), names = new Set<string>();
    const isolated = new Map<string, Uint8Array>();
    for (const member of members.children) {
      const target = resolveSourceLocation(path, member.text.trim()), bytes = files.get(target);
      if (!bytes || names.has(target) || target === "OFD.xml" || target === path) throw new Error("版本文件缺失或位置有歧义。");
      budget += bytes.length;
      if (budget > 512 * 1024 * 1024) throw new Error("历史版本超出单次完整核验容量。");
      names.add(target);
      isolated.set(target, bytes);
      protectedFiles.set(target, bytes);
    }
    if (!names.has(document)) throw new Error("版本清单中缺少文档入口。");
    const xml = applySourceEdits(entry.text, [remove, { start: roots[0]!.contentAt, end: roots[0]!.closeAt,
      value: "/" + escapeAnnotationText(document) }]);
    isolated.set("OFD.xml", encoder.encode(xml));
    const graph = inspectArchiveParts(readSourceBase(new Uint8Array(), isolated));
    if (graph.reachability.disconnected.length || graph.references.some(edge => !edge.target)) {
      throw new Error("版本清单与文档实际引用不一致。");
    }
    snapshots.push({ id, names, bytes: writeSourceArchive(isolated) });
  }
  return { current: writeSourceArchive(current), snapshots, restore };

  /** @param bytes - Validated current document. @returns Restored package after checking every protected file. */
  function restore(bytes: Uint8Array): Uint8Array {
    const output = new Map(readSourceArchive(bytes, {}));
    for (const [name, data] of protectedFiles) {
      const existing = output.get(name);
      if (existing && !equal(existing, data)) throw new Error("归档改写将改变历史版本共用的文件 " + name);
      output.set(name, data);
    }
    const xml = parseSourceXml(output.get("OFD.xml")!, "OFD.xml");
    const target = sourceChild(xml.root, "DocBody")!;
    const at = sourceChild(target, "Signatures")?.outerStart ?? target.closeAt;
    output.set("OFD.xml", encoder.encode(applySourceEdits(xml.text, [{ start: at, end: at, value: entry.text.slice(remove.start, remove.end) }])));
    const result = writeSourceArchive(output), reopened = readSourceArchive(result, {});
    for (const [name, data] of protectedFiles) if (!equal(reopened.get(name), data)) throw new Error("历史文件回读不一致。");
    return result;
  }
}

/** @param actual - Read-back bytes. @param original - Original version file. @returns Byte equality. */
function equal(actual: Uint8Array | undefined, original: Uint8Array): boolean {
  return !!actual && actual.length === original.length && original.every((byte, i) => actual[i] === byte);
}

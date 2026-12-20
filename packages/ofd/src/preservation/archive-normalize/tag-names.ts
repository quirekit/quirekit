import { editSourceAttribute } from "../xml/edits";
import { ofdNamespace, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import type { ArchivePartEdits } from "./types";

/**
 * Assigns the standard prefix to legacy default-namespace CustomTags references and their
 * native indexes. Never rewrite a business payload or displace an existing prefix binding.
 * @param root - Standard document or tag index.
 * @param part - Lexical changes in this structural part.
 */
export function normalizeArchiveTagNames(root: SourceElement, part: ArchivePartEdits): void {
  if (root.namespace !== ofdNamespace || !["Document", "CustomTags"].includes(root.localName)) return;
  const nodes = root.localName === "Document" ? sourceChildren(root, "CustomTags") : [root];
  const binding = root.attributes.get("xmlns:ofd")?.value;
  if (binding !== undefined && binding !== ofdNamespace) return;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]!;
    const localBinding = node.attributes.get("xmlns:ofd")?.value;
    if (node.namespace !== ofdNamespace || !["CustomTags", "CustomTag", "FileLoc", "SchemaLoc"].includes(node.localName)
      || (localBinding !== undefined && localBinding !== ofdNamespace)) return;
    for (const child of node.children) nodes.push(child);
  }
  if (!nodes.some(node => node.name === node.localName)) return;
  if (!binding) editSourceAttribute(root, "xmlns:ofd", ofdNamespace, part.edits);
  for (const node of nodes) {
    if (node.name !== node.localName) continue;
    const start = node.outerStart + 1;
    part.edits.push({ start, end: start, value: "ofd:" });
    if (!node.selfClosing) part.edits.push({ start: node.closeAt + 2, end: node.closeAt + 2, value: "ofd:" });
  }
  part.changes.push({ clause: "GB/T 33190 7.1", path: part.path, message: "自定义标引索引及引用使用标准 ofd 前缀，保留原命名空间。" });
}

import { writeSourceArchive } from "../../archive";
import type { SourceBase } from "../../model/types";
import { applySourceEdits } from "../../xml/edits";
import { sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import type { OFDArchiveProjection, OFDArchiveStructureResult } from "../types";

/**
 * Isolate each DocBody, then resolve its graph and permissions with the same normalizer
 * as a standalone input. Never bind a subordinate ID to a definition of the first root.
 * @param base - Opened multi-document file before any mutation.
 * @param bodies - Original entry order.
 * @param projection - Static projection with source evidence.
 * @param normalize - Ordinary single-root normalization.
 * @returns The merged candidate, or a located failure before any delivery.
 */
export function mergeDocuments(base: SourceBase, bodies: readonly SourceElement[], projection: OFDArchiveProjection,
  normalize: (bytes: Uint8Array, evidence: OFDArchiveProjection) => OFDArchiveStructureResult): OFDArchiveStructureResult {
  const xml = base.xml.get("OFD.xml")!;
  const rest: OFDArchiveStructureResult[] = [];
  try {
    // Each isolated root is checked as a complete package. Bound repeated work on shared files.
    const volume = [...base.entries.values()].reduce((total, data) => total + data.length, 0);
    if (bodies.length > 256 || volume * bodies.length > 512 * 1024 * 1024) {
      throw new Error("合并文档超出单次完整核验容量。");
    }
    if (base.signatureStatus !== "absent" || projection.signatures.length || projection.attachments || projection.documents
      || bodies.some(body => sourceChild(body, "Versions") || sourceChild(body, "Signatures"))
      || base.documents.size !== bodies.length) throw new Error("多文档含签名、历史版本或重复入口，不能直接合并。");
    for (const path of [...base.documents.keys()].slice(1)) {
      const document = base.xml.get(path)!.root;
      if (document.children.some(node => ["Annotations", "Attachments", "CustomTags", "Bookmarks", "Outlines"].includes(node.localName))) {
        throw new Error("后续文档包含独立注释、附件或导航标引，须完整移交，不能仅合并页面。");
      }
    }
    for (const body of bodies.slice(1)) {
      const result = normalize(isolate(body), { ...projection, forAppend: true });
      if (result.blockers.length) return result;
      rest.push(result);
    }
    const merged = normalize(isolate(bodies[0]!), { ...projection, documents: rest });
    return { ...merged, changes: [...rest.flatMap(item => item.changes), ...merged.changes] };
  } catch (error) {
    return { entries: base.entries, archiveEntry: base.entries.get("OFD.xml")!, structuralPaths: [], changes: [],
      blockers: [{ clause: "6.2.1 c", path: "OFD.xml", message: error instanceof Error ? error.message : "无法无损合并文档。" }] };
  }

  /** @param selected - Sole retained document body. @returns Owned package with an isolated root. */
  function isolate(selected: SourceElement) {
    const entries = new Map(base.entries);
    const edits = sourceChildren(xml.root, "DocBody").filter(body => body !== selected)
      .map(body => ({ start: body.outerStart, end: body.outerEnd, value: "" }));
    entries.set("OFD.xml", new TextEncoder().encode(applySourceEdits(xml.text, edits)));
    return writeSourceArchive(entries);
  }
}

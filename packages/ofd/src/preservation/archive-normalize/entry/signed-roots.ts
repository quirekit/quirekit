import { resolveSourceLocation } from "../../archive";
import { inspectArchiveParts } from "../../archive-check/references";
import type { SourceBase } from "../../model/types";
import { sourceChild } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import type { OFDArchiveProjection } from "../types";

/**
 * Bind original verification results and stamps to each root before creating any copies.
 * IDs are local to a list. File identity, owner and original page identity stay distinct.
 * @param base - Original multi-document package.
 * @param bodies - Ordered entry records.
 * @param evidence - Verification of the original bytes, never of a synthetic isolated file.
 * @returns Projection and independently checked sibling descriptors for one document.
 */
export function documentEvidence(base: SourceBase, bodies: readonly SourceElement[], evidence: OFDArchiveProjection) {
  const descriptors = new Map<string, string>();
  const owners = new Map<SourceElement, string>();
  for (const body of bodies) {
    const location = sourceChild(body, "DocRoot")?.text.trim();
    const owner = location && resolveSourceLocation("OFD.xml", location);
    if (!owner || !base.documents.has(owner)) throw new Error("未找到多文档的唯一入口。");
    owners.set(body, owner);
    const list = sourceChild(body, "Signatures");
    if (list) bind(resolveSourceLocation("OFD.xml", list.text.trim()), owner);
  }
  const values = new Set<string>();
  for (const signature of evidence.signatures) {
    bind(signature.signaturePath, signature.documentPath);
    const path = signature.signedValuePath;
    if (!path || values.has(path)) throw new Error("签名值缺失或被多个签名共用，无法确认来源。");
    values.add(path);
  }
  if (evidence.signedScene && new Set(base.pages.map(page => page.path)).size !== base.pages.length) {
    throw new Error("不同页面共用相同的内容路径，无法唯一确定签章位置。");
  }
  if (descriptors.size && evidence.retainSignatures) throw new Error("合并会改写受保护的多文档入口，无法同时保留有效签名。");

  /** @param path - Security descriptor. @param owner - Its unique original owner. */
  function bind(path: string, owner: string): void {
    if (!base.documents.has(owner) || !base.entries.has(path) || descriptors.has(path)) {
      throw new Error("签名列表或描述文件缺失、共用或无法关联原文档。");
    }
    descriptors.set(path, owner);
  }

  /** @param body - One entry. @returns Its original evidence and descriptors checked by siblings. */
  return function scope(body: SourceElement) {
    const owner = owners.get(body)!;
    const pages = new Set(base.pages.filter(page => page.documentPath === owner).map(page => page.path));
    const other = new Set([...descriptors].filter(([, document]) => document !== owner).map(([path]) => path));
    const scene = evidence.signedScene;
    return { other, projection: { ...evidence, forAppend: true,
      signatures: evidence.signatures.filter(item => item.documentPath === owner),
      signedScene: scene && { ...scene, pages: scene.pages.filter(page => pages.has(page.path)) } } };
  };
}

/**
 * Each document validates its own complete signature chain. Bytes covered by another
 * signature remain addressable until all matching original signatures have been examined.
 * No unknown descriptor is exempted from the ordinary orphan checks.
 * @param base - One isolated entry with the original package members.
 * @param other - Descriptors owned by independently processed sibling roots.
 * @returns The local signature declarations and all active content references.
 */
export function inspectDocumentParts(base: SourceBase, other?: ReadonlySet<string>) {
  const graph = inspectArchiveParts(base);
  if (!other?.size) return graph;
  const parts = new Map(graph.parts);
  for (const path of other) parts.delete(path);
  // Digest coverage may cross roots. Keep every ordinary reference, including seals
  // and signed values, so shared payloads still fail the ownership check.
  const references = graph.references.filter(ref => !other.has(ref.path) || ref.kind !== "签名保护的文件");
  return { ...graph, parts, references };
}

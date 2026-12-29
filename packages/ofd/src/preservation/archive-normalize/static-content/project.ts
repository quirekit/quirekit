import type { inspectArchiveParts } from "../../archive-check/references";
import type { SourceBase } from "../../model/types";
import { applySourceEdits } from "../../xml/edits";
import { ofdNamespace, parseSourceXml, sourceChildren } from "../../xml/parse";
import type { OFDArchiveProjection } from "../types";
import { appendDocuments, normalizeAttachmentIds } from "../attachments/project";
import { projectArchiveIdentity } from "../entry/identity";
import { projectRedundantCrops } from "../entry/crop";
import { retireExtensions } from "../extensions/project";
import { writeAnnotations } from "./annotations";
import { placePageScans } from "./scans";
import { projectResources } from "./resources";
import { projectLinks } from "./links";
import { projectSignatures } from "./signatures";
import type { StaticPlan } from "./types";
import { editsFor } from "./xml";

/**
 * All new annotation, drawing and resource IDs share the document ID space. Some producers
 * understate MaxUnitID, especially when appending annotations after the last page was written.
 * @param graph - Original package graph.
 * @param declared - Original maximum.
 * @returns Highest occupied or declared ID.
 */
export function highestId(graph: StaticPlan["graph"], declared: number): number {
  let maximum = declared;
  for (const path of graph.reachability.structural) {
    const root = graph.parts.get(path)?.root;
    if (!root || ["Signatures", "Signature"].includes(root.localName)) continue;
    const pending = [root];
    for (let i = 0; i < pending.length; i++) {
      const node = pending[i]!;
      const value = Number(node.attributes.get("ID")?.value);
      if (Number.isSafeInteger(value)) maximum = Math.max(maximum, value);
      for (const child of node.children) pending.push(child);
    }
  }
  return maximum;
}

/** @param base - Source snapshot. @param graph - Standard parts in the same coordinates.
 * @returns One empty transaction over the only current document.
 */
export function createStaticPlan(base: SourceBase, graph: StaticPlan["graph"]): StaticPlan {
  const documentPath = base.documents.keys().next().value!;
  const plan: StaticPlan = { base, graph, documentPath, maximum: 0, edits: new Map(), writes: new Map(), removed: new Set(),
    extensionImageIds: new Set(), additions: new Map(), references: new Map(), changes: [], blockers: [] };
  return plan;
}

/**
 * Stages every cross-part update against the same source offsets before normalizing page geometry.
 * @param base - Read-only input.
 * @param graph - Original reference and part graph.
 * @param evidence - Matched signature and appearance facts.
 * @returns Pending work. On failure the caller discards all entries.
 */
export function projectArchiveContent(base: SourceBase, graph: ReturnType<typeof inspectArchiveParts>,
  evidence: OFDArchiveProjection): StaticPlan {
  const plan = createStaticPlan(base, graph), { documentPath } = plan;
  let clause = "6.2.2";
  try {
    const containers = sourceChildren(base.xml.get(documentPath)!.root, "CommonData"), common = containers[0];
    if (!common || containers.length !== 1 || common.selfClosing) {
      plan.blockers.push({ clause: "7.5 表 5", path: documentPath, message: "缺少唯一且有内容的 CommonData。" });
      return plan;
    }
    const maxima = sourceChildren(common, "MaxUnitID"), maximum = maxima[0];
    const declared = maximum ? Number(maximum.text) : 0;
    if (maxima.length > 1 || (maximum && (maximum.children.length || !/^\+?\d+$/u.test(maximum.text.trim())))
      || !Number.isSafeInteger(declared) || declared > 4294967295) {
      plan.blockers.push({ clause: "7.5 表 6", path: documentPath, message: "MaxUnitID 重复或取值无效。" });
      return plan;
    }
    clause = "7.4 表 4";
    if (!evidence.retainSignatures && !evidence.forAppend) projectArchiveIdentity(plan);
    const initial = highestId(graph, declared);
    plan.maximum = initial;
    clause = "6.2.3 a";
    projectRedundantCrops(plan);
    if (plan.blockers.length) return plan;
    clause = "6.12";
    retireExtensions(plan, evidence.resolveExtension);
    if (plan.blockers.length) return plan;
    clause = "6.15.1";
    normalizeAttachmentIds(plan, evidence.attachments);
    clause = "6.2.6 a";
    projectResources(plan);
    if (plan.blockers.length) return plan;
    clause = "6.2.4 b";
    placePageScans(plan);
    clause = "6.3.3 b";
    projectLinks(plan);
    clause = "6.13";
    projectSignatures(plan, evidence);
    if (plan.blockers.length) return plan;
    clause = "6.2.1 c";
    const imported = evidence.documents?.length ? appendDocuments(plan, evidence.documents) : [];
    clause = "6.10.1";
    writeAnnotations(plan, imported);
    if (!maximum) {
      // Reconstruct only the document counter. Existing object IDs and references never change.
      const value = '<ofd:MaxUnitID xmlns:ofd="' + ofdNamespace + '">' + plan.maximum + "</ofd:MaxUnitID>";
      editsFor(plan, documentPath).push({ start: common.contentAt, end: common.contentAt, value });
      plan.changes.push({ clause: "7.5 表 6", path: documentPath, message: "按已有及新增对象标识补齐 MaxUnitID。" });
    } else if (plan.maximum > declared) {
      if (initial > declared) plan.changes.push({ clause: "7.5 表 6", path: documentPath, message: "按已有标识更新 MaxUnitID。" });
      editsFor(plan, documentPath).push({ start: maximum.contentAt, end: maximum.closeAt, value: String(plan.maximum) });
    }
    const encoder = new TextEncoder();
    for (const [path, edits] of plan.edits) {
      if (!edits.length) continue;
      const xml = base.xml.get(path) ?? parseSourceXml(base.entries.get(path)!, path);
      // Edits apply right to left. At a shared offset, remove the old reference first and insert
      // DocumentRes before PublicRes so the serialized order is PublicRes then DocumentRes.
      edits.sort((a, b) => b.end - a.end || Number(a.value.startsWith("<ofd:PublicRes ")) - Number(b.value.startsWith("<ofd:PublicRes ")));
      plan.writes.set(path, encoder.encode(applySourceEdits(xml.text, edits)));
    }
  } catch (error) {
    plan.blockers.push({ clause, path: documentPath, message: error instanceof Error ? error.message : "不能完整固化签署信息或页面注释。" });
  }
  return plan;
}

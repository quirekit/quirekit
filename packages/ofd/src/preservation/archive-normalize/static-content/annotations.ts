import { createArchiveTargetIndex } from "../../archive-check/targets";
import { readSourcePageArea } from "../../page/read";
import { createArchiveGotoResolver, type ArchiveGotoResolver } from "../targets";
import { freezeLinkPath } from "./links";
import { fixedWatermark } from "./watermark";
import { readSourceAnnotationIndex } from "../../structure/annotations/read";
import { escapeAnnotationText } from "../../structure/annotations/write";
import { editSourceAttribute } from "../../xml/edits";
import { ofdNamespace, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceElement, SourceEdit } from "../../xml/types";
import { annotationTimeField, projectAnnotationDate } from "../entry/dates";
import { append, editsFor, insertLocation, newPath } from "./xml";
import type { StaticPlan } from "./types";

const drawingHints = new Set(["qk.kind", "qk.color", "qk.opacity", "qk.width", "qk.geometry"]);
const staticFacts = new Set([annotationTimeField, "Subject", "qk.thread", "qk.part", "qk.shape", "原文档", "原签名标识", "签章人名称", "签名人", "证书编号", "签章时间",
  "签名时间", "摘要算法", "签署时文档摘要值", "原件验签结果", "原件证书信任", "印章名称", "目标页面", "目标书签", "目标位置"]);

/**
 * Keeps standard appearance graphics as authoritative. Only editor hints already represented in
 * that appearance can be discarded. Unknown parameters may alter a producer's rendering.
 * @param plan - Projection and verified Sign references.
 * @param path - Original annotation file.
 * @param node - Existing annotation.
 * @param pagePath - Physical owner of the native appearance.
 * @param indexPath - Original mapping from the annotation file to its page.
 * @param resolve - Destination resolver for existing links.
 */
function freezeAnnotation(plan: StaticPlan, path: string, node: SourceElement, pagePath: string, indexPath: string,
  resolve: ArchiveGotoResolver): void {
  const edits = editsFor(plan, path), start = edits.length;
  const appearance = sourceChild(node, "Appearance");
  if (!appearance) throw new Error("缺少注释外观。");
  const ref = node.attributes.get("SignRef")?.value;
  const original = ref === undefined ? undefined : plan.references.get(ref);
  // A changed document body need not affect this comment. A changed comment or page mapping
  // cannot safely inherit the signature's original attribution.
  if (original && (original.changed.has(path) || original.changed.has(indexPath))) {
    plan.blockers.push({ clause: "6.13.2", path, message: "原件的签名注释或页面对应关系已更改，无法确认签署信息的归属。" });
    return;
  }
  const signed = original?.parameters;
  if (ref !== undefined && original === undefined) {
    plan.blockers.push({ clause: "6.13.2", path, message: "注释 SignRef 无法对应原签名，或缺少可关联的签名人、签名时间和签署时摘要。" });
    return;
  }
  const group = sourceChild(node, "Parameters");
  const fields = group ? sourceChildren(group, "Parameter") : [];
  const hints = fields.filter(field => drawingHints.has(field.attributes.get("Name")?.value ?? ""));
  const printable = fields.filter(field => field.attributes.get("Name")?.value === "sw_printable");
  const watermark = fields.length > 1 && !signed && fixedWatermark(node, fields, appearance, readSourcePageArea(plan.base, pagePath)?.physicalBox);
  if (watermark) {
    hints.push(...fields);
    plan.changes.push({ clause: "6.10.1 a", path, message: "核对水印位置和原生外观，保留实际绘制并去除生成参数。" });
  }
  const time = projectAnnotationDate(plan, path, node, fields, edits);
  if (time === undefined) return;
  if (!node.attributes.has("Creator")) editSourceAttribute(node, "Creator", "", edits);
  for (const field of watermark ? [] : fields) {
    const name = field.attributes.get("Name")?.value ?? "";
    // An explicit empty appearance has nothing to print. Never manufacture a mark from a sibling page.
    // A negative or conflicting hint can change what a printer must draw.
    if (name === "sw_printable" && printable.length === 1 && !field.children.length
      && node.attributes.get("Type")?.value === "Watermark" && (appearance.children.length || appearance.selfClosing && fields.length === 1)
      && ["true", "1"].includes(field.text.trim()) && ["true", "1"].includes(node.attributes.get("Print")?.value.trim() ?? "true")) {
      hints.push(field);
      editSourceAttribute(node, "Print", "true", edits);
      continue;
    }
    if (drawingHints.has(name) && appearance.children.length) continue;
    if (name === "视频封面" && !signed && node.attributes.get("Subtype")?.value === "MediaSummary"
      && !appearance.children.length && !field.children.length) continue;
    if (!staticFacts.has(name) || (signed && !name.startsWith("qk."))) {
      plan.blockers.push({ clause: "6.10.1", path, message: `待核对注释参数“${name}”的外观影响。` });
      return;
    }
  }
  for (const key of ["ReadOnly", "NoZoom", "NoRotate"]) {
    if (node.attributes.get(key)?.value !== "true") editSourceAttribute(node, key, "true", edits);
  }
  const link = !group && ref === undefined && node.attributes.get("Type")?.value === "Link"
    && sourceChildren(node, "Appearance").length === 1 ? freezeLinkPath(plan, path, appearance, resolve) : "";
  const added = time + (signed ?? "") + link;
  if (group && hints.length === fields.length && !added) {
    edits.push({ start: group.outerStart, end: group.outerEnd, value: "" });
  } else {
    for (const hint of hints) edits.push({ start: hint.outerStart, end: hint.outerEnd, value: "" });
  }
  if (added) {
    edits.push(group ? append(group, added) : { start: appearance.outerStart, end: appearance.outerStart,
      value: `<ofd:Parameters xmlns:ofd="${ofdNamespace}">${added}</ofd:Parameters>` });
  }
  if (signed) {
    editSourceAttribute(node, "SignRef", undefined, edits);
    plan.changes.push({ clause: "6.13.2", path, message: "在原注释中记录签名属性并移除 SignRef。" });
  }
  flattenBlocks(appearance, edits);
  if (edits.length > start) plan.changes.push({ clause: "6.10.1", path, message: "固化注释外观，设为只读、不缩放、不旋转。" });
}

/** @param parent - Appearance or nested page block. @param edits - Original-coordinate replacements. */
function flattenBlocks(parent: SourceElement, edits: SourceEdit[]): void {
  for (const block of sourceChildren(parent, "PageBlock")) {
    if ([...block.attributes.keys()].some(key => key !== "ID") || block.text.trim()) {
      throw new Error("嵌套注释页块包含独立属性，不能直接展开。");
    }
    edits.push({ start: block.outerStart, end: block.contentAt, value: "" });
    if (!block.selfClosing) edits.push({ start: block.closeAt, end: block.outerEnd, value: "" });
    flattenBlocks(block, edits);
  }
}

/** @param plan - Independent archive candidate.
 * @param imported - Mapped page annotation records from subsequent document roots.
 */
export function writeAnnotations(plan: StaticPlan, imported: readonly string[]): void {
  const { base, documentPath, writes, additions } = plan;
  for (const ref of plan.graph.references) {
    if (!ref.target && (ref.part === "Annotations" || ref.part === "PageAnnot") && plan.graph.reachability.structural.has(ref.path)) {
      plan.blockers.push({ clause: "6.10.1", path: ref.path, message: "缺少" + ref.kind + "文件 " + ref.location + "，请核对原件，无法确认原有注释是否完整。" });
      return;
    }
  }
  const index = readSourceAnnotationIndex(base, base.entries, documentPath);
  const targets = index && createArchiveTargetIndex(base.xml.get(documentPath)!.root, base.pages);
  const resolve = index && createArchiveGotoResolver(base.xml.get(documentPath)!.root, base.pages);
  const pages = new Map(base.pages.map(page => [page.id, page.path]));
  const last = new Map(index?.files.map(file => [file.pageId, file]));
  const paths = new Set<string>();
  const encoder = new TextEncoder();
  for (const file of index?.files ?? []) {
    const pagePath = pages.get(file.pageId);
    if (!pagePath || paths.has(file.path)) throw new Error("注释文件被重复引用或指向不存在的页面。");
    paths.add(file.path);
    // Resolve existing links against the original root, before the pending imported IDs become visible.
    for (const node of sourceChildren(file.xml.root, "Annot")) {
      if (!targets?.validLink(node)) {
        plan.blockers.push({ clause: "6.3.3 b", path: file.path, message: "链接注释的目标不在原文档内、存在歧义或与目标位置不一致。" });
        continue;
      }
      freezeAnnotation(plan, file.path, node, pagePath, index!.path, resolve!);
    }
    // Management stamps and page numbers may occupy separate files on the same page.
    // Preserve the original file stack and append new appearances exactly once, at the top.
    if (last.get(file.pageId) !== file) continue;
    pages.delete(file.pageId);
    const added = additions.get(file.pageId);
    if (added) editsFor(plan, file.path).push(append(file.xml.root, added.join("")));
  }

  const records: string[] = [];
  for (const pageId of pages.keys()) {
    const added = additions.get(pageId);
    if (!added) continue;
    if (!/^\d+$/u.test(pageId)) throw new Error("页面标识无效。");
    const path = newPath(plan, `ArchiveAnnots/Page-${pageId}.xml`);
    records.push(`<ofd:Page xmlns:ofd="${ofdNamespace}" PageID="${pageId}"><ofd:FileLoc>/${escapeAnnotationText(path)}</ofd:FileLoc></ofd:Page>`);
    writes.set(path, encoder.encode(`<ofd:PageAnnot xmlns:ofd="${ofdNamespace}">${added.join("")}</ofd:PageAnnot>`));
  }
  for (const record of imported) records.push(record);
  if (!records.length) return;
  if (index) {
    editsFor(plan, index.path).push(append(index.xml.root, records.join("")));
  } else {
    const path = newPath(plan, "ArchiveAnnots/Annotations.xml");
    writes.set(path, encoder.encode(`<ofd:Annotations xmlns:ofd="${ofdNamespace}">${records.join("")}</ofd:Annotations>`));
    editsFor(plan, documentPath).push(insertLocation(base.xml.get(documentPath)!.root,
      ["CustomTags", "Attachments", "Extensions"], "Annotations", path));
  }
}

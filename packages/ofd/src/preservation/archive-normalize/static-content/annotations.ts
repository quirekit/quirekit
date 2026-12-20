import { readSourcePageArea } from "../../page/read";
import { fixedWatermark } from "./watermark";
import { readSourceAnnotationIndex } from "../../structure/annotations/read";
import { escapeAnnotationText } from "../../structure/annotations/write";
import { editSourceAttribute } from "../../xml/edits";
import { ofdNamespace, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceElement, SourceEdit } from "../../xml/types";
import { append, editsFor, insertLocation, newPath } from "./xml";
import type { StaticPlan } from "./types";

const drawingHints = new Set(["qk.kind", "qk.color", "qk.opacity", "qk.width", "qk.geometry"]);
const staticFacts = new Set(["Subject", "qk.thread", "qk.part", "qk.shape", "原签名标识", "签章人名称", "签名人", "证书编号", "签章时间",
  "签名时间", "摘要算法", "签署时文档摘要值", "印章名称", "目标页面", "目标书签", "目标位置"]);

/**
 * Keeps standard appearance graphics as authoritative. Only editor hints already represented in
 * that appearance can be discarded. Unknown parameters may alter a producer's rendering.
 * @param plan - Projection and verified Sign references.
 * @param path - Original annotation file.
 * @param node - Existing annotation.
 * @param pagePath - Physical owner of the native appearance.
 */
function freezeAnnotation(plan: StaticPlan, path: string, node: SourceElement, pagePath: string): void {
  const edits = editsFor(plan, path), start = edits.length;
  const appearance = sourceChild(node, "Appearance");
  if (!appearance) throw new Error("缺少注释外观。");
  const ref = node.attributes.get("SignRef")?.value;
  const signed = ref === undefined ? undefined : plan.references.get(ref);
  if (ref !== undefined && signed === undefined) {
    plan.blockers.push({ clause: "6.13.2", path, message: "注释 SignRef 无法对应原件中的数字签名。" });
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
  // DateTime stamps from desktop producers must be projected onto the original calendar day.
  const date = node.attributes.get("LastModDate")?.value;
  if (date && /^\d{4}-\d{2}-\d{2}[T ]\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)?$/u.test(date)
    && Number.isFinite(Date.parse(date.replace(" ", "T")))) {
    editSourceAttribute(node, "LastModDate", date.slice(0, 10), edits);
    plan.changes.push({ clause: "6.10.1 a", path, message: `注释日期按原时间 ${date} 的日历日期保存。` });
  }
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
    if (!staticFacts.has(name) || (signed && !name.startsWith("qk."))) {
      plan.blockers.push({ clause: "6.10.1", path, message: `待核对注释参数“${name}”的外观影响。` });
      return;
    }
  }
  for (const key of ["ReadOnly", "NoZoom", "NoRotate"]) {
    if (node.attributes.get(key)?.value !== "true") editSourceAttribute(node, key, "true", edits);
  }
  if (group && hints.length === fields.length && !signed) {
    edits.push({ start: group.outerStart, end: group.outerEnd, value: "" });
  } else {
    for (const hint of hints) edits.push({ start: hint.outerStart, end: hint.outerEnd, value: "" });
  }
  if (signed) {
    editSourceAttribute(node, "SignRef", undefined, edits);
    edits.push(group ? append(group, signed) : { start: appearance.outerStart, end: appearance.outerStart,
      value: `<ofd:Parameters xmlns:ofd="${ofdNamespace}">${signed}</ofd:Parameters>` });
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

/** @param plan - Independent archive candidate. */
export function writeAnnotations(plan: StaticPlan): void {
  const { base, documentPath, writes, additions } = plan;
  const index = readSourceAnnotationIndex(base, base.entries, documentPath);
  const pages = new Set(base.pages.map(page => page.id));
  const paths = new Set<string>();
  const encoder = new TextEncoder();
  for (const file of index?.files ?? []) {
    if (!pages.delete(file.pageId) || paths.has(file.path)) throw new Error("注释页面引用不唯一或指向不存在的页面。");
    paths.add(file.path);
    const pagePath = base.pages.find(page => page.id === file.pageId)!.path;
    for (const node of sourceChildren(file.xml.root, "Annot")) freezeAnnotation(plan, file.path, node, pagePath);
    const added = additions.get(file.pageId);
    if (added) editsFor(plan, file.path).push(append(file.xml.root, added.join("")));
  }

  const records: string[] = [];
  for (const pageId of pages) {
    const added = additions.get(pageId);
    if (!added) continue;
    if (!/^\d+$/u.test(pageId)) throw new Error("页面标识无效。");
    const path = newPath(plan, `ArchiveAnnots/Page-${pageId}.xml`);
    records.push(`<ofd:Page xmlns:ofd="${ofdNamespace}" PageID="${pageId}"><ofd:FileLoc>/${escapeAnnotationText(path)}</ofd:FileLoc></ofd:Page>`);
    writes.set(path, encoder.encode(`<ofd:PageAnnot xmlns:ofd="${ofdNamespace}">${added.join("")}</ofd:PageAnnot>`));
  }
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

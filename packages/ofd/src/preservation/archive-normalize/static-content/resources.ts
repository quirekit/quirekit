import { resolveSourceLocation } from "../../archive";
import { applySourceEdits } from "../../xml/edits";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceEdit, SourceElement } from "../../xml/types";
import { recordVideoImage, retireMedia } from "./media";
import type { StaticPlan } from "./types";
import { editsFor, insertLocation } from "./xml";

/** @param node - Existing declaration. @returns Its complete lexical removal. */
function omit(node: SourceElement): SourceEdit {
  return { start: node.outerStart, end: node.outerEnd, value: "" };
}

/**
 * Collect font demand and playback dependencies before any resources or actions are removed.
 * @param plan - Original package graph.
 * @returns Font IDs, video image appearances and references outside the original signatures.
 */
function resourceDemand(plan: StaticPlan) {
  const fonts = new Set<number>();
  const playback = new Map<number, string>();
  const media = new Map<number, string>();
  const incoming = new Map<string, number>();
  const posters = new Map<number, Set<string>>();
  const pages = new Set(plan.base.pages.map(page => page.path));
  for (const edge of plan.graph.references) {
    if (edge.target && edge.kind !== "签名保护的文件" && plan.graph.reachability.structural.has(edge.path)) {
      incoming.set(edge.target, (incoming.get(edge.target) ?? 0) + 1);
    }
  }
  for (const path of plan.graph.reachability.structural) {
    const root = plan.graph.parts.get(path)?.root;
    if (!root) continue;
    const pending = [root];
    for (let i = 0; i < pending.length; i++) {
      const node = pending[i]!;
      const font = node.attributes.get("Font");
      if (font) fonts.add(Number(font.value));
      if (node.namespace === ofdNamespace && node.localName === "MultiMedia") {
        const id = Number(node.attributes.get("ID")?.value);
        media.set(id, media.has(id) ? "" : node.attributes.get("Type")?.value.trim() ?? "");
      }
      if (node.namespace === ofdNamespace && node.parent?.localName === "Action" && ["Movie", "Sound"].includes(node.localName)) {
        const id = Number(node.attributes.get("ResourceID")?.value);
        const kind = node.localName === "Movie" ? "Video" : "Audio";
        playback.set(id, playback.has(id) && playback.get(id) !== kind ? "" : kind);
        if (kind === "Video" && pages.has(path)) recordVideoImage(posters, id, path, node);
      }
      for (const child of node.children) pending.push(child);
    }
  }
  for (const [id, kind] of playback) {
    if (!kind || !Number.isSafeInteger(id) || id <= 0 || media.get(id) !== kind) {
      plan.blockers.push({ clause: "6.2.6 g", path: plan.documentPath, message: "播放动作未指向唯一的同类音视频资源，无法保留摘要。" });
    }
  }
  return { fonts, incoming, posters };
}

/**
 * Removes unused editor fallback declarations. A complete unused font must not travel with an
 * archive solely because the editing session once offered it in a font menu.
 * @param group - Font declarations in this resource part.
 * @param used - All font IDs referenced by standard markup.
 * @returns Partial group edits, or removal of an empty group.
 */
function unusedFonts(group: SourceElement, used: Set<number>): SourceEdit[] {
  const unused = sourceChildren(group, "Font").filter(font => {
    const id = Number(font.attributes.get("ID")?.value);
    return Number.isSafeInteger(id) && id > 0 && !used.has(id);
  });
  return unused.length === group.children.length ? [omit(group)] : unused.map(omit);
}

/**
 * Separates the shared resource roles without moving binary files. A mixed resource is split
 * beside its source, retaining BaseLoc and every resource ID. References are ordered as in CommonData.
 * @param plan - Independent candidate.
 */
export function projectResources(plan: StaticPlan): void {
  const { base, documentPath } = plan;
  const common = sourceChild(base.xml.get(documentPath)!.root, "CommonData")!;
  const { fonts, incoming, posters } = resourceDemand(plan);
  if (plan.blockers.length) return;
  const encoder = new TextEncoder();
  const seen = new Set<string>();
  const declarations = common.children.filter(child => ["DocumentRes", "PublicRes"].includes(child.localName))
    .map(ref => ({ owner: documentPath, ref }));
  for (const page of base.pages) {
    for (const ref of sourceChildren(base.xml.get(page.path)!.root, "PageRes")) {
      declarations.push({ owner: page.path, ref });
    }
  }
  for (const { owner, ref } of declarations) {
    const path = resolveSourceLocation(owner, ref.text.trim());
    const bytes = base.entries.get(path);
    if (!bytes) throw new Error(`资源引用缺失：${path}。`);
    if (seen.has(path)) {
      editsFor(plan, owner).push(omit(ref));
      plan.changes.push({ clause: "6.2.6 a", path, message: "移除指向同一文档资源的重复引用。" });
      continue;
    }
    seen.add(path);
    const { root, text } = parseSourceXml(bytes, path);
    if (root.localName !== "Res" || root.namespace !== ofdNamespace) throw new Error("资源文件根元素无效。");
    const publicEdits: SourceEdit[] = [], documentEdits: SourceEdit[] = [];
    let publicCount = 0, documentCount = 0;
    for (const group of root.children) {
      if (group.localName === "Fonts" || group.localName === "ColorSpaces") {
        const unused = group.localName === "Fonts" ? unusedFonts(group, fonts) : [];
        if (unused.length) plan.changes.push({ clause: "6.2.6 b", path, message: "清理未被页面、注释或裁剪区使用的字型声明。" });
        if (!unused.some(edit => edit.start === group.outerStart)) publicCount++;
        publicEdits.push(...unused);
        documentEdits.push(omit(group));
      } else {
        const retired = group.localName === "MultiMedias" ? retireMedia(plan, path, group, incoming, posters) : [];
        if (!retired.some(edit => edit.start === group.outerStart)) documentCount++;
        documentEdits.push(...retired);
        publicEdits.push(omit(group));
      }
    }
    const originalIsPublic = ref.localName === "PublicRes";
    const keep = originalIsPublic ? publicCount : documentCount;
    const move = originalIsPublic ? documentCount : publicCount;
    const docEdits = editsFor(plan, documentPath);
    if (keep) {
      const edits = originalIsPublic ? publicEdits : documentEdits;
      if (edits.length) plan.writes.set(path, encoder.encode(applySourceEdits(text, edits)));
    }
    if (ref.localName === "PageRes" && keep) {
      // Move only the reference. Asset paths continue to resolve from Res/BaseLoc, not from Document.xml.
      docEdits.push(insertLocation(common, ["TemplatePage", "DefaultCS"], "DocumentRes", path));
      plan.changes.push({ clause: "6.2.6 a", path, message: "已将页面多媒体或绘制参数注册到文档资源。" });
    }
    if ((!keep || ref.localName === "PageRes") && root.children.length) editsFor(plan, owner).push(omit(ref));
    if (!move) continue;
    const target = keep ? path + ".archive.xml" : path;
    if (keep && base.entries.has(target)) throw new Error("拆分后的资源文件名已被占用。");
    const edits = originalIsPublic ? documentEdits : publicEdits;
    plan.writes.set(target, encoder.encode(applySourceEdits(text, edits)));
    const role = originalIsPublic ? "DocumentRes" : "PublicRes";
    const following = originalIsPublic ? ["TemplatePage", "DefaultCS"] : ["DocumentRes", "TemplatePage", "DefaultCS"];
    docEdits.push(insertLocation(common, following, role, target));
    plan.changes.push({ clause: "6.2.6 a", path, message: `已按资源类型整理到 ${role}。` });
  }
}

import { sm3 } from "../../../security/algorithms/sm3";
import { escapeAnnotationText } from "../../structure/annotations/write";
import { ofdNamespace, sourceChildren } from "../../xml/parse";
import type { SourceEdit, SourceElement } from "../../xml/types";
import type { StaticPlan } from "./types";
import { actionEffect } from "../actions";
import { allocate, parameters } from "./xml";

/**
 * Collect actual page images that invoke a movie before the actions disappear. An
 * unlinked reuse of the same bitmap cannot inherit the role of the clickable image.
 * @param posters - Unique appearances per movie in this document.
 * @param video - Local video resource ID checked by resource admission.
 * @param path - Physical page part.
 * @param effect - Movie inside a native action.
 */
export function recordVideoImage(posters: Map<number, Set<string>>, video: number, path: string, effect: SourceElement): void {
  const action = effect.parent, actions = action?.parent, image = actions?.parent;
  if (!action || action.attributes.get("Event")?.value !== "CLICK" || actionEffect(action) !== effect
    || actions?.localName !== "Actions" || actions.namespace !== ofdNamespace || image?.localName !== "ImageObject"
    || image.namespace !== ofdNamespace || !["Play", "Stop", "Pause", "Resume"].includes(effect.attributes.get("Operator")?.value ?? "Play")) return;
  let parent = image.parent;
  while (parent?.localName === "PageBlock") parent = parent.parent;
  if (parent?.localName !== "Layer" || parent.parent?.localName !== "Content" || parent.parent.parent?.localName !== "Page") return;
  const attributes = ["ID", "ResourceID", "Boundary", "CTM"].map(key => image.attributes.get(key)?.value.trim() ?? "");
  const rows = posters.get(video) ?? new Set<string>();
  rows.add(JSON.stringify([path, ...attributes]));
  posters.set(video, rows);
}

/**
 * Retire AV resources when splitting a resource file. Leave still-image posters in their
 * original paint order. Once the declarations and playback actions are gone, the ordinary
 * reachability pass removes the files and any empty resource parts.
 * @param plan - Original file graph and pending static annotations.
 * @param path - Original resource part, before any move to DocumentRes.
 * @param group - A MultiMedias element.
 * @param incoming - Number of reachable references to each resolved asset.
 * @param posters - Physical image bindings attached to each video.
 * @returns Original-coordinate removals for the document-resource half of the split.
 */
export function retireMedia(plan: StaticPlan, path: string, group: SourceElement, incoming: ReadonlyMap<string, number>,
  posters: ReadonlyMap<number, ReadonlySet<string>>): SourceEdit[] {
  const media = sourceChildren(group, "MultiMedia");
  const removed = media.filter(node => ["Audio", "Video"].includes(node.attributes.get("Type")?.value.trim() ?? ""));
  if (!removed.length) return [];
  const targets = new Map(plan.graph.parts.get(path)!.references.filter(edge => edge.kind === "多媒体")
    .map(edge => [edge.location, edge.target]));
  const uses = new Map<string, number>();
  const digests = new Map<string, string>();
  for (const node of removed) {
    const target = targets.get(sourceChildren(node, "MediaFile")[0]?.text.trim() ?? "");
    if (target) uses.set(target, (uses.get(target) ?? 0) + 1);
  }
  const page = plan.base.pages[0]?.id;
  const edits: SourceEdit[] = [];
  for (const node of removed) {
    const files = sourceChildren(node, "MediaFile");
    const location = files[0]?.text.trim();
    const target = location && targets.get(location);
    const data = target && plan.base.entries.get(target);
    const id = node.attributes.get("ID")?.value.trim();
    const kind = node.attributes.get("Type")!.value.trim() === "Audio" ? "音频" : "视频";
    if (!page || !id || !/^\d+$/u.test(id) || !data || files.length !== 1 || node.children.length !== 1
      || files[0]!.children.length || node.text.trim() || !target) {
      plan.blockers.push({ clause: "6.2.6 g", path, message: `${kind}资源 ${id ?? ""} 缺失或引用不明确，无法保留摘要。` });
      continue;
    }
    // An asset with a second, non-playback role would survive normal pruning. Do not delete
    // that role or leave an undisclosed AV payload under an attachment or image reference.
    if (incoming.get(target) !== uses.get(target)) {
      plan.blockers.push({ clause: "6.2.6 g", path, message: `${kind}资源 ${id} 同时用于其他内容，须先分离。` });
      continue;
    }
    const digest = digests.get(target) ?? Array.from(sm3(data), byte => byte.toString(16).padStart(2, "0")).join("");
    digests.set(target, digest);
    const summary = `${kind}资源 ${id}，${target}，${data.length} 字节，SM3 ${digest}`;
    // A nonprinting document-level remark on the first page records even unplayed media.
    // It contains no destination, trigger or drawable content.
    const list = plan.additions.get(page) ?? [];
    const images = posters.get(Number(id));
    const bindings = images ? "<ofd:Parameters>" + parameters({ 视频封面: "[" + [...images].join(",") + "]" }) + "</ofd:Parameters>" : "";
    list.push(`<ofd:Annot xmlns:ofd="${ofdNamespace}" ID="${allocate(plan)}" Type="Link" Subtype="MediaSummary"` +
      ` Creator="QuireKit" LastModDate="${new Date().toISOString().slice(0, 10)}" Visible="false" Print="false"` +
      ` ReadOnly="true" NoZoom="true" NoRotate="true"><ofd:Remark>${escapeAnnotationText(summary)}</ofd:Remark>` +
      bindings + '<ofd:Appearance Boundary="0 0 1 1"/></ofd:Annot>');
    plan.additions.set(page, list);
    plan.changes.push({ clause: "6.2.6 g", path, message: `已移除${kind}资源 ${id}，摘要存于首页注释。` });
    edits.push({ start: node.outerStart, end: node.outerEnd, value: "" });
  }
  return edits.length === group.children.length ? [{ start: group.outerStart, end: group.outerEnd, value: "" }] : edits;
}

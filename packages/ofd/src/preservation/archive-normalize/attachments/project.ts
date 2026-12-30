import { findSourceEntryPath, resolveSourceLocation } from "../../archive";
import { editSourceAttribute } from "../../xml/edits";
import { ofdNamespace, sourceChild, sourceChildren } from "../../xml/parse";
import type { StaticPlan } from "../static-content/types";
import { append, editsFor, newPath } from "../static-content/xml";
import { escapeAnnotationText as escape } from "../../structure/annotations/write";
import type { OFDArchiveProjection } from "../types";
import { collectAttachments } from "./roots";
import { appendFixedPages } from "./append";
import { collectNavigation } from "../entry/navigation";

/**
 * Attachment IDs are XML identifiers. The only native consumers, GotoA actions, are removed
 * before delivery. Do not conflate duplicate original IDs or steal another attachment's name.
 * @param plan - Saved package and pending edits to the reachable attachment list.
 * @param transfer - Ordered dispositions for the current input snapshot.
 */
export function normalizeAttachmentIds(plan: StaticPlan, transfer: OFDArchiveProjection["attachments"]): void {
  let processed = false;
  for (const path of plan.graph.reachability.structural) {
    const root = plan.graph.parts.get(path)?.root;
    if (root?.localName !== "Attachments") continue;
    const items = sourceChildren(root, "Attachment");
    const used = new Set(items.map(node => node.attributes.get("ID")?.value.trim()));
    if (used.size !== items.length) throw new Error("附件标识重复，须先确认附件归属。");
    if (transfer) {
      if (processed || !transfer.items.length || !transfer.summary.trim() || root.children.length !== items.length) {
        throw new Error("不能唯一确定待处理附件列表。");
      }
      processed = true;
      transferAttachments(plan, path, transfer, used);
    }
    const replaced = new Set(transfer?.items.map(item => item.index));
    for (const [index, node] of items.entries()) {
      if (replaced.has(index)) continue;
      const id = node.attributes.get("ID")?.value.trim();
      if (!node.attributes.get("Format")?.value.trim()) {
        const name = node.attributes.get("Name")?.value ?? "", location = sourceChild(node, "FileLoc")?.text.trim() ?? "";
        const suffix = /\.([a-z0-9]+)$/iu;
        const format = (suffix.exec(name)?.[1] ?? suffix.exec(location)?.[1])?.toLowerCase();
        if (format === "txt" || format === "xml") {
          editSourceAttribute(node, "Format", format, editsFor(plan, path));
          plan.changes.push({ clause: "6.15.1", path, message: "依据后缀补全附件格式，保留前须核验文本内容。" });
        }
      }
      if (!id || !/^\d+$/u.test(id)) continue;
      let replacement = "att-" + id;
      for (let suffix = 1; used.has(replacement); suffix++) replacement = "att-" + id + "-" + suffix;
      used.add(replacement);
      editSourceAttribute(node, "ID", replacement, editsFor(plan, path));
      plan.changes.push({ clause: "6.15.1", path, message: `将附件标识 ${id} 规范为 ${replacement}，保留原附件内容。` });
    }
  }
  if (transfer && !processed) throw new Error("附件列表缺失。");
}

/**
 * @param plan - Independent candidate.
 * @param path - Attachment index.
 * @param transfer - Verified dispositions in list order.
 * @param used - Existing attachment IDs.
 */
function transferAttachments(plan: StaticPlan, path: string, transfer: NonNullable<OFDArchiveProjection["attachments"]>,
  used: Set<string | undefined>): void {
  const root = plan.graph.parts.get(path)!.root!, edits = editsFor(plan, path);
  const document = plan.base.xml.get(plan.documentPath)!.root;
  const common = sourceChild(document, "CommonData")!;
  const additions = new Map<string, string[]>(), appended: string[] = [];
  let last = -1;
  for (const item of transfer.items) {
    const entry = root.children[item.index];
    const file = entry && sourceChild(entry, "FileLoc");
    const location = file?.text.trim();
    const target = location && findSourceEntryPath(plan.base.entries, resolveSourceLocation(path, location));
    if (item.index <= last || !entry || entry.attributes.get("ID")?.value !== item.id || entry.children.length !== 1
      || !file || file.children.length || !target || target !== item.path) throw new Error("附件记录与移出清单不对应。");
    last = item.index;
    if (item.pages) {
      if (sourceChild(common, "DefaultCS")) throw new Error("不能将附件合并到使用独立默认颜色空间的文档。");
      appended.push(appendFixedPages(plan, item.pages, additions, item.extensionImageIds));
    }
    edits.push({ start: entry.outerStart, end: entry.outerEnd, value: "" });
    plan.changes.push({ clause: "6.15.2", path: item.path,
      message: item.pages ? "附件已转换为版式页并在正文后依次追加。" : "附件移入归档包，副本内保留摘要和位置。" });
  }
  insertPages(plan, additions, appended);
  let id = "archive-summary";
  for (let seq = 1; used.has(id); seq++) id = "archive-summary-" + seq;
  const summary = newPath(plan, "ArchivePages/Summary.txt");
  plan.writes.set(summary, new TextEncoder().encode(transfer.summary));
  edits.push(append(root, '<ofd:Attachment xmlns:ofd="' + ofdNamespace + '" ID="' + id + '" Name="附件说明.txt" Format="txt">' +
    "<ofd:FileLoc>/" + escape(summary) + "</ofd:FileLoc></ofd:Attachment>"));
}

/** @param plan - Shared document candidate. @param additions - Imported definitions by role.
 * @param appended - Remapped page declarations in source order.
 */
function insertPages(plan: StaticPlan, additions: Map<string, string[]>, appended: readonly string[]): void {
  const document = plan.base.xml.get(plan.documentPath)!.root;
  const common = sourceChild(document, "CommonData")!, pages = sourceChild(document, "Pages")!;
  if (appended.length) {
    const docEdits = editsFor(plan, plan.documentPath);
    docEdits.push(append(pages, appended.join("")));
    // Right-to-left lexical edits at a shared offset must insert templates before resources.
    for (const [name, following] of [["TemplatePage", ["DefaultCS"]], ["DocumentRes", ["TemplatePage", "DefaultCS"]],
      ["PublicRes", ["DocumentRes", "TemplatePage", "DefaultCS"]]] as const) {
      const value = additions.get(name)?.join("");
      const at = common.children.find(node => following.some(key => key === node.localName))?.outerStart ?? common.closeAt;
      if (value) docEdits.push({ start: at, end: at, value });
    }
  }
}

/** @param plan - First document's static projection.
 * @param documents - Later self-contained documents in entry order.
 * @returns Page records for the primary archive's shared annotation index.
 */
export function appendDocuments(plan: StaticPlan, documents: readonly import("../types").OFDArchiveStructureResult[]): readonly string[] {
  const additions = new Map<string, string[]>();
  if (sourceChild(sourceChild(plan.base.xml.get(plan.documentPath)!.root, "CommonData")!, "DefaultCS")) {
    throw new Error("合并需要相同的默认颜色空间。");
  }
  const merge = { navigation: collectNavigation(plan), attachments: collectAttachments(plan), records: [] as string[] };
  const pages = documents.map(document => appendFixedPages(plan, document.entries, additions, document.extensionImageIds, merge));
  merge.attachments.finish();
  merge.navigation.finish();
  insertPages(plan, additions, pages);
  plan.changes.push({ clause: "6.2.1 c", path: "OFD.xml", message: "按入口顺序合并 " + (documents.length + 1) + " 份文档，重映射标识和资源。" });
  return merge.records;
}

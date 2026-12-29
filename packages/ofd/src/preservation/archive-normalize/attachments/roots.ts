import { resolveSourceLocation } from "../../archive";
import type { SourceBase } from "../../model/types";
import { escapeAnnotationText as escape } from "../../structure/annotations/write";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../../xml/parse";
import type { StaticPlan } from "../static-content/types";
import { append, editsFor, insertLocation, newPath } from "../static-content/xml";

const ns = ' xmlns:ofd="' + ofdNamespace + '"';

/** @param base - One isolated document.
 * @param owner - Its original document path.
 * @returns One complete local list, if present. Missing references must never be treated as an empty list.
 */
function attachmentList(base: SourceBase, owner: string) {
  const refs = sourceChildren(base.xml.get(owner)!.root, "Attachments");
  if (!refs.length) return;
  if (refs.length !== 1 || refs[0]!.children.length) throw new Error("附件列表入口无法唯一确定。");
  const path = resolveSourceLocation(owner, refs[0]!.text.trim()), data = base.entries.get(path);
  if (!data) throw new Error("缺少附件列表：" + path);
  const root = parseSourceXml(data, path).root, items = sourceChildren(root, "Attachment");
  if (root.namespace !== ofdNamespace || root.localName !== "Attachments" || items.length !== root.children.length
    || root.text.trim() || [...root.attributes.keys()].some(key => key !== "xmlns" && !key.startsWith("xmlns:"))) {
    throw new Error("无法确认附件列表的完整结构：" + path);
  }
  return { path, root, items };
}

/**
 * Reconcile attachment identity only after local GotoA actions have been retired. Keep payloads
 * at their original package paths so the delivery check can compare them to the signed source.
 * @param plan - Isolated primary document.
 * @returns Ordered collector and final singleton insertion.
 */
export function collectAttachments(plan: StaticPlan) {
  const primary = attachmentList(plan.base, plan.documentPath);
  const used = new Set(primary?.items.map(item => item.attributes.get("ID")?.value.trim()));
  const records: string[] = [];
  let sequence = 0;

  /** @param child - Normalized secondary document.
   * @param owner - File containing the attachment list reference.
   */
  function add(child: SourceBase, owner: string): void {
    const list = attachmentList(child, owner);
    if (!list) return;
    const ids = new Set<string>();
    for (const item of list.items) {
      const file = sourceChild(item, "FileLoc"), id = item.attributes.get("ID")?.value.trim();
      if (!id || ids.has(id) || !file || item.children.length !== 1 || item.text.trim() || file.children.length
        || [...file.attributes.keys()].some(key => key !== "xmlns" && !key.startsWith("xmlns:"))) {
        throw new Error("附件记录的标识或位置不明确：" + list.path);
      }
      ids.add(id);
      const path = resolveSourceLocation(list.path, file.text.trim()), data = child.entries.get(path);
      if (!data || plan.base.entries.has(path) || plan.writes.has(path)) throw new Error("附件文件缺失或路径与其他内容共用：" + path);
      let target = id;
      while (used.has(target)) target = "archive-att-" + ++sequence;
      used.add(target);

      // Rebind the location to the package root. The new list can live in an unrelated directory.
      let attributes = ns;
      for (const [name, field] of item.attributes) {
        if (name === "xmlns" || name.startsWith("xmlns:")) continue;
        if (name.includes(":")) throw new Error("未知附件属性：" + name);
        attributes += " " + name + '="' + escape(name === "ID" ? target : field.value) + '"';
      }
      records.push("<ofd:Attachment" + attributes + "><ofd:FileLoc>/" + escape(path) + "</ofd:FileLoc></ofd:Attachment>");
      plan.writes.set(path, data);
      plan.changes.push({ clause: "6.15", path, message: "从 " + owner + " 迁入附件 " + id + "，合并后标识为 " + target + "。" });
    }
  }

  /** Write a single list reference even when only later documents have attachments. */
  function finish(): void {
    if (!records.length) return;
    if (primary) {
      editsFor(plan, primary.path).push(append(primary.root, records.join("")));
      return;
    }
    const path = newPath(plan, "ArchivePages/Attachments.xml");
    const root = plan.base.xml.get(plan.documentPath)!.root;
    editsFor(plan, plan.documentPath).push(insertLocation(root, ["Extensions"], "Attachments", path));
    plan.writes.set(path, new TextEncoder().encode("<ofd:Attachments" + ns + ">" + records.join("") + "</ofd:Attachments>"));
  }

  return { add, finish };
}

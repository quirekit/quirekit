import { escapeAnnotationText as escape } from "../../structure/annotations/write";
import { ofdNamespace, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import type { StaticPlan } from "../static-content/types";
import { append, editsFor } from "../static-content/xml";

const namespace = ' xmlns:ofd="' + ofdNamespace + '"';
const nodes = new Set(["OutlineElem", "Bookmark", "Dest", "Actions", "Action", "Goto"]);

/** @param root - A single document.
 * @returns Its bookmarks in declaration order, rejecting duplicate names within one domain.
 */
function definitions(root: SourceElement): Map<string, SourceElement> {
  const list = sourceChild(root, "Bookmarks");
  const result = new Map<string, SourceElement>();
  if (!list) return result;
  const children = sourceChildren(list, "Bookmark");
  if (children.length !== list.children.length || list.text.trim() || !children.length) throw new Error("书签列表结构无效。");
  for (const item of children) {
    const name = item.attributes.get("Name")?.value;
    if (!name || result.has(name)) throw new Error("同一文档内的书签缺名或重名，不能合并。");
    result.set(name, item);
  }
  return result;
}

/**
 * Only jump destinations from independently normalized documents may enter the shared
 * navigation tree. The first document keeps its names and its automatic open action.
 * @param plan - Isolated primary document during assembly.
 * @returns Collector for subsequent documents and a single final insertion step.
 */
export function collectNavigation(plan: StaticPlan) {
  const main = plan.base.xml.get(plan.documentPath)!.root;
  const used = new Set(definitions(main).keys());
  const outlines: string[] = [], bookmarks: string[] = [];
  let number = 1;

  /**
   * @param root - Another normalized document in entry order.
   * @param id - Numeric identifier mapping restricted to that document.
   * @returns Local-to-merged bookmark names, also used in that document's page actions.
   */
  function add(root: SourceElement, id: (value: string) => string): ReadonlyMap<string, string> {
    number++;
    const local = definitions(root), names = new Map<string, string>();
    for (const name of local.keys()) {
      let chosen = name, suffix = 1;
      while (used.has(chosen)) {
        chosen = name + "（文档 " + number + (suffix === 1 ? "" : "-" + suffix) + "）";
        suffix++;
      }
      names.set(name, chosen);
      used.add(chosen);
    }
    const pages = new Set(sourceChildren(sourceChild(root, "Pages")!, "Page").map(page => Number(page.attributes.get("ID")?.value)));

    // Rebuild only the admitted subtree. Prefix declarations inherited from Document
    // may be different in each input and must never be inherited from the primary file.
    /** @param node - Current outline, action or destination.
     * @param top - Whether this node needs its own namespace binding.
     * @param opening - The secondary document's DO becomes an explicit user-selected jump.
     * @returns A self-contained fragment with local references rebound.
     */
    function serialize(node: SourceElement, top: boolean, opening: boolean): string {
      if (node.namespace !== ofdNamespace || !nodes.has(node.localName) || node.text.trim()) {
        throw new Error("大纲或书签中包含不能独立迁移的导航内容。");
      }
      let attributes = top ? namespace : "";
      for (const [key, attribute] of node.attributes) {
        if (key === "xmlns" || key.startsWith("xmlns:")) continue;
        if (key.includes(":")) throw new Error("导航中存在未识别的命名空间属性。");
        let value = attribute.value;
        if (node.localName === "Bookmark" && key === "Name") {
          const mapped = names.get(value);
          if (!mapped) throw new Error("书签目标不在当前文档内。");
          value = mapped;
        } else if (node.localName === "Dest" && key === "PageID") {
          if (!pages.has(Number(value))) throw new Error("导航目标页不在当前文档内。");
          value = id(value);
        } else if (node.localName === "Action" && key === "Event") {
          if (value !== (opening ? "DO" : "CLICK")) throw new Error("导航动作与所属对象不一致。");
          value = "CLICK";
        }
        attributes += " " + key + '="' + escape(value) + '"';
      }
      const name = "ofd:" + node.localName;
      return "<" + name + attributes + ">" + node.children.map(child => serialize(child, false, opening)).join("") + "</" + name + ">";
    }

    const open = sourceChild(root, "Actions"), group = sourceChild(root, "Outlines");
    if (open) {
      outlines.push("<ofd:OutlineElem" + namespace + ' Title="文档 ' + number + ' 打开位置">' + serialize(open, false, true) + "</ofd:OutlineElem>");
      plan.changes.push({ clause: "6.2.2 c", path: plan.documentPath, message: "文档 " + number + " 打开位置已转为大纲入口，避免合并后自动跳离首文档。" });
    }
    if (group) {
      if (group.text.trim() || !group.children.length) throw new Error("大纲列表结构无效。");
      for (const node of group.children) outlines.push(serialize(node, true, false));
    }
    for (const item of local.values()) bookmarks.push(serialize(item, true, false));
    if (group || local.size) plan.changes.push({ clause: "6.2.5", path: plan.documentPath,
      message: "已按文档 " + number + " 原有目标迁移大纲与 " + local.size + " 个书签。" });
    return names;
  }

  /** Append once per singleton. The document ordering pass restores the schema sequence. */
  function finish(): void {
    const edits = editsFor(plan, plan.documentPath);
    for (const [name, items] of [["Bookmarks", bookmarks], ["Outlines", outlines]] as const) {
      if (!items.length) continue;
      const parent = sourceChild(main, name);
      if (parent) edits.push(append(parent, items.join("")));
      else edits.push(append(main, "<ofd:" + name + namespace + ">" + items.join("") + "</ofd:" + name + ">"));
    }
  }
  return { add, finish };
}

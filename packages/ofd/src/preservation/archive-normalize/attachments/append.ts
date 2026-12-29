import { resolveSourceLocation } from "../../archive";
import { readArchivePageAreaDocuments } from "../../archive-check/page-area/read";
import { readSourceBase } from "../../model/read";
import { escapeAnnotationText as escape } from "../../structure/annotations/write";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceXml } from "../../xml/types";
import type { StaticPlan } from "../static-content/types";
import { appendixIds, transferMember } from "./members";
import type { collectAttachments } from "./roots";
import type { collectNavigation } from "../entry/navigation";
import { readSourceAnnotationIndex } from "../../structure/annotations/read";
import { relocateNotes } from "../entry/annotations";

/**
 * Move an isolated fixed-layout attachment into the main page tree. Resource IDs, locations,
 * page IDs and paper settings belong to the enclosure until this point.
 * @param plan - Parent candidate.
 * @param entries - Normalized attachment members.
 * @param common - Grouped declarations to insert in schema order.
 * @param extensionImages - Producer drawings to relocate with the copied page objects.
 * @param merge - Navigation and annotation collectors used only when combining document roots.
 * @returns New page entries in the attachment's original order.
 */
export function appendFixedPages(plan: StaticPlan, entries: ReadonlyMap<string, Uint8Array>, common: Map<string, string[]>,
  extensionImages?: ReadonlySet<string>, merge?: { navigation: ReturnType<typeof collectNavigation>;
    attachments: ReturnType<typeof collectAttachments>; records: string[] }): string {
  const child = readSourceBase(new Uint8Array(), entries);
  const [areas] = readArchivePageAreaDocuments(child);
  if (child.documents.size !== 1 || child.signatureStatus !== "absent" || !areas?.pages.length) throw new Error("附件没有独立的静态页面。");
  const document = child.xml.get(areas.path)!.root, declarations = sourceChild(document, "CommonData")!;
  if (document.children.some(node => node.localName === "Extensions" || (!merge && ["Attachments", "Annotations"].includes(node.localName)))
    || sourceChild(declarations, "DefaultCS")) throw new Error("附件仍有嵌套附件、注释、扩展或独立默认颜色空间，不能直接合并。");

  // Collect definitions first. The next pass can then resolve references regardless of producer order.
  const pages = sourceChildren(sourceChild(document, "Pages")!, "Page");
  const templates = sourceChildren(declarations, "TemplatePage");
  const members = new Map<string, SourceXml>();
  const resources = declarations.children.filter(node => ["PublicRes", "DocumentRes"].includes(node.localName));
  for (const node of [...resources, ...templates]) {
    const path = resolveSourceLocation(areas.path, node.attributes.get("BaseLoc")?.value ?? node.text.trim());
    const data = entries.get(path);
    if (!data || members.has(path)) throw new Error("附件中的资源或模板声明重复或缺失。");
    members.set(path, parseSourceXml(data, path));
  }
  for (const page of areas.pages) members.set(page.path, child.xml.get(page.path)!);
  const notes = merge && readSourceAnnotationIndex(child, entries, areas.path);
  const roots = [...pages, ...templates, ...Array.from(members.values(), xml => xml.root)];
  if (notes) for (const file of notes.files) roots.push(file.xml.root);
  const id = appendixIds(plan, roots, !!merge);
  const bookmarks = merge?.navigation.add(document, id);
  merge?.attachments.add(child, areas.path);
  if (extensionImages) for (const value of extensionImages) plan.extensionImageIds.add(id(value));
  const ns = ' xmlns:ofd="' + ofdNamespace + '"';
  for (const node of [...resources, ...templates]) {
    const name = node.localName;
    const original = resolveSourceLocation(areas.path, node.attributes.get("BaseLoc")?.value ?? node.text.trim());
    const path = transferMember(plan, entries, id, original, members.get(original)!);
    const group = common.get(name) ?? [];
    if (name === "TemplatePage") {
      const order = node.attributes.get("ZOrder")?.value;
      group.push("<ofd:TemplatePage" + ns + ' ID="' + id(node.attributes.get("ID")!.value) + '" BaseLoc="/' + escape(path) +
        '"' + (order ? ' ZOrder="' + escape(order) + '"' : "") + "/>");
    } else group.push("<ofd:" + name + ns + ">/" + escape(path) + "</ofd:" + name + ">");
    common.set(name, group);
  }
  const paths = new Map<string, string>();
  const markup = areas.pages.map((page, index) => {
    if (!page.effective || page.own === undefined) throw new Error("无法确认附件页面区域。");
    const path = transferMember(plan, entries, id, page.path, members.get(page.path)!, page.own ? undefined : page.effective, bookmarks);
    paths.set(page.path, path);
    return "<ofd:Page" + ns + ' ID="' + id(pages[index]!.attributes.get("ID")!.value) + '" BaseLoc="/' + escape(path) + '"/>';
  }).join("");
  if (merge && notes && bookmarks) {
    relocateNotes(plan, child, notes.files, id, bookmarks, paths, merge.records);
  }
  return markup;
}

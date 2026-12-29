import { resolveSourceLocation } from "../../archive";
import { pageAreaInsertion } from "../../page/write";
import { escapeAnnotationText as escape } from "../../structure/annotations/write";
import { applySourceEdits, editSourceAttribute } from "../../xml/edits";
import { ofdNamespace } from "../../xml/parse";
import type { SourceEdit, SourceElement, SourceXml } from "../../xml/types";
import { allocate, newPath } from "../static-content/xml";
import type { StaticPlan } from "../static-content/types";
import type { ArchivePageArea } from "../../archive-check/page-area/types";
import { serializeArea } from "../page-areas";

const references = new Set(["ID", "TemplateID", "DrawParam", "Font", "ResourceID", "Substitution",
  "ImageMask", "Thumbnail", "ColorSpace", "Relative", "PageID"]);

/** @param root - Imported markup.
 * @param navigation - Whether page-local jumps have been normalized in their source document.
 * @returns Standard elements in breadth-first order.
 */
function elements(root: SourceElement, navigation: boolean): SourceElement[] {
  const list = [root];
  for (const node of list) {
    const localJump = navigation && node.parent === root && root.localName === "Page";
    if (node.namespace !== ofdNamespace || ["PageRes", "SignRef"].includes(node.localName) || (node.localName === "Actions" && !localJump)
      || node.attributes.has("SignRef")) throw new Error("附件中有不能独立追加的引用或非标准内容。");
    for (const child of node.children) list.push(child);
  }
  return list;
}

/**
 * @param plan - Parent ID allocator.
 * @param roots - All page, resource and page tree declarations in the enclosure.
 * @param navigation - Enables verified page-open jumps during multi-document assembly.
 * @returns A closed ID mapping, never resolving a missing reference against the parent.
 */
export function appendixIds(plan: StaticPlan, roots: readonly SourceElement[], navigation: boolean) {
  const map = new Map<number, string>();
  for (const root of roots) {
    for (const node of elements(root, navigation)) {
      const attr = node.attributes.get("ID");
      if (!attr) continue;
      const id = Number(attr.value);
      if (!Number.isSafeInteger(id) || id <= 0 || map.has(id)) throw new Error("附件内部标识重复或无效。");
      map.set(id, String(allocate(plan)));
    }
  }
  return (value: string) => {
    const mapped = map.get(Number(value));
    if (!mapped) throw new Error("附件引用的对象不在该附件内。");
    return mapped;
  };
}

/**
 * Place resources under new names and rewrite only audited reference sites. This prevents a
 * relative location in an attachment from binding to an unrelated file in the main package.
 * @param plan - Output graph.
 * @param entries - Isolated enclosure.
 * @param id - Closed numeric reference mapping.
 * @param path - Original page or resource path.
 * @param xml - Original page or resource markup.
 * @param area - Effective paper inherited from the enclosure, when needed.
 * @param bookmarks - Names from this isolated document, absent for ordinary attachments.
 * @returns The new absolute member name, without the leading slash.
 */
export function transferMember(plan: StaticPlan, entries: ReadonlyMap<string, Uint8Array>, id: ReturnType<typeof appendixIds>,
  path: string, xml: SourceXml, area?: ArchivePageArea, bookmarks?: ReadonlyMap<string, string>): string {
  const { root } = xml, edits: SourceEdit[] = [];
  const destination = newPath(plan, "ArchivePages/Part-" + allocate(plan) + ".xml");
  const resource = root.localName === "Res";
  const base = resource && resolveSourceLocation(path, (root.attributes.get("BaseLoc")?.value ?? ".") + "/file");
  if (resource) editSourceAttribute(root, "BaseLoc", ".", edits);
  if (area) edits.push(pageAreaInsertion(root, serializeArea(area, root, "Area")));
  for (const node of elements(root, !!bookmarks)) {
    if (node.localName === "Bookmark") {
      const name = bookmarks?.get(node.attributes.get("Name")?.value ?? "");
      if (!name || node.parent?.localName !== "Goto") throw new Error("页面跳转的书签不在当前文档内。");
      editSourceAttribute(node, "Name", escape(name), edits);
    }
    for (const [name, attribute] of node.attributes) {
      if (references.has(name)) editSourceAttribute(node, name, id(attribute.value), edits);
    }
    if (["Thumbnail", "Substitution"].includes(node.localName)) {
      edits.push({ start: node.contentAt, end: node.closeAt, value: id(node.text) });
    }
    const profile = node.attributes.get("Profile");
    if (profile) editSourceAttribute(node, "Profile", asset(profile.value), edits);
    if (["FontFile", "MediaFile", "ICCProfile"].includes(node.localName)) {
      edits.push({ start: node.contentAt, end: node.closeAt, value: asset(node.text.trim()) });
    }
  }
  plan.writes.set(destination, new TextEncoder().encode(applySourceEdits(xml.text, edits)));
  return destination;

  /** @param location - File location inside this resource. @returns A safe absolute OFD location. */
  function asset(location: string): string {
    const input = base && entries.get(resolveSourceLocation(base, location));
    if (!input) throw new Error("附件资源文件缺失。");
    const extension = /\.[a-z0-9]{1,8}$/iu.exec(location)?.[0] ?? ".bin";
    const output = newPath(plan, "ArchivePages/Asset-" + allocate(plan) + extension);
    plan.writes.set(output, input);
    return "/" + escape(output);
  }
}

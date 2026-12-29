import { findMisplacedSourceEntry, findSourceEntryPath, resolveSourceLocation } from "../archive";
import type { SourceBase } from "../model/types";
import { ofdNamespace, parseSourceXml } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import { readArchiveReachability } from "./reachability";
import type { ArchivePart, ArchiveReference } from "./types";

/**
 * Where GB/T 33190-2016 lets a part name another package file: the part's root element, the element holding the
 * location (with its parent where the name alone is ambiguous) and the attribute, or text when none, plus what the
 * target is. Resource files resolve their data files against the root's `BaseLoc` (table 18).
 */
const sites = [
  { root: "OFD", parent: "DocBody", element: "DocRoot", kind: "文档", part: "Document" },
  { root: "OFD", parent: "DocInfo", element: "Cover", kind: "封面图像" },
  { root: "OFD", parent: "DocBody", element: "Signatures", kind: "签名列表", part: "Signatures" },
  { root: "OFD", parent: "Versions", element: "Version", attribute: "BaseLoc", kind: "版本", part: "DocVersion" },
  { root: "Document", parent: "CommonData", element: "PublicRes", kind: "资源", part: "Res" },
  { root: "Document", parent: "CommonData", element: "DocumentRes", kind: "资源", part: "Res" },
  { root: "Document", parent: "CommonData", element: "TemplatePage", attribute: "BaseLoc", kind: "模板页", part: "Page" },
  { root: "Document", parent: "Pages", element: "Page", attribute: "BaseLoc", kind: "页面", part: "Page" },
  { root: "Document", parent: "Document", element: "Annotations", kind: "注释索引", part: "Annotations" },
  { root: "Document", parent: "Document", element: "Attachments", kind: "附件列表", part: "Attachments" },
  { root: "Document", parent: "Document", element: "CustomTags", kind: "自定义标引", part: "CustomTags" },
  { root: "Document", parent: "Document", element: "Extensions", kind: "扩展信息", part: "Extensions" },
  { root: "Page", parent: "Page", element: "PageRes", kind: "资源", part: "Res" },
  { root: "Res", element: "FontFile", kind: "字体" },
  { root: "Res", element: "MediaFile", kind: "多媒体" },
  { root: "Res", parent: "ColorSpaces", element: "ColorSpace", attribute: "Profile", kind: "颜色配置" },
  { root: "Res", element: "ICCProfile", kind: "颜色配置" },
  { root: "Annotations", parent: "Page", element: "FileLoc", kind: "注释", part: "PageAnnot" },
  { root: "Attachments", parent: "Attachment", element: "FileLoc", kind: "附件" },
  { root: "CustomTags", parent: "CustomTag", element: "FileLoc", kind: "自定义数据", part: "opaque" },
  { root: "CustomTags", parent: "CustomTag", element: "SchemaLoc", kind: "自定义数据模式", part: "opaque" },
  { root: "Extensions", parent: "Extension", element: "ExtendData", kind: "扩展数据", part: "opaque" },
  { root: "Signatures", parent: "Signatures", element: "Signature", attribute: "BaseLoc", kind: "签名", part: "Signature" },
  { root: "Signature", parent: "References", element: "Reference", attribute: "FileRef", kind: "签名保护的文件", part: "auto" },
  { root: "Signature", parent: "Signature", element: "SignedValue", kind: "签名值" },
  { root: "Signature", parent: "Seal", element: "BaseLoc", kind: "印章" },
  { root: "DocVersion", parent: "FileList", element: "File", kind: "版本文件", part: "auto" },
  { root: "DocVersion", parent: "DocVersion", element: "DocRoot", kind: "文档", part: "Document" },
  { root: "DocEntries", parent: "DocEntries", element: "SignedValueLoc", kind: "完整性签名值" }
] as const;

/** Roots with no outgoing locations still need to be recognized when reached by a signature or version. */
const knownRoots = new Set<string>([...sites.map(site => site.root), "PageAnnot", "Encryptions"]);

/**
 * Inspects all standard XML for missing references and traces the members reachable from the main entry.
 * @param base - Source graph with every edit applied.
 * @param excludeDigests - Require each protected file to be reachable through a separate document edge.
 * @returns Parsed parts and reachability evidence over the same reference index.
 */
export function inspectArchiveParts(base: SourceBase, excludeDigests = false) {
  const parts = new Map<string, ArchivePart>();
  const image = archiveImageLookup(base.entries);
  for (const path of base.entries.keys()) if (/\.xml$/iu.test(path)) readPart(path);
  const reachability = readArchiveReachability(base.entries, readPart);
  return { parts, references: [...parts.values()].flatMap(part => part.references), reachability };

  /** @param path - Actual package member. @returns Its cached standard root and outgoing references. */
  function readPart(path: string): ArchivePart {
    const existing = parts.get(path);
    if (existing) return existing;
    const original = readPartReferences(base, path, image);
    // A digital signature's protected appearance is addressed by its own Reference.
    const directory = path.slice(0, path.lastIndexOf("/") + 1);
    const result = excludeDigests && original.root?.localName === "Signature"
      ? { ...original, references: original.references.filter(edge => edge.part !== "auto"
        || edge.target === directory + "Appearance.png" || edge.target === directory + "Appearance.jpg") } : original;
    parts.set(path, result);
    return result;
  }
}

/** @param base - Source graph. @param path - Actual member.
 * @param image - Exact image binding for archival inspection. Ordinary version reading keeps compatible lookups.
 * @returns Standard part and its file references, if recognized.
 */
export function readPartReferences(base: Pick<SourceBase, "entries" | "xml">, path: string,
  image?: ReturnType<typeof archiveImageLookup>): ArchivePart {
  const bytes = base.entries.get(path);
  if (!bytes) return { references: [] };
  let root: SourceElement;
  try { root = base.xml.get(path)?.root ?? parseSourceXml(bytes, path).root; }
  catch { return { references: [] }; }
  if (root.namespace !== ofdNamespace || !knownRoots.has(root.localName)) return { references: [] };
  const references: ArchiveReference[] = [];
  const local = sites.filter(site => site.root === root.localName);
  const owner = root.localName === "Res" ? resourceOwner(path, root) : path;
  visit(root, undefined);
  return { root, references };

  /** @param element - Element to match. @param parent - Its parent, absent for the root. */
  function visit(element: SourceElement, parent: SourceElement | undefined): void {
    for (const site of local) {
      if (site.element !== element.localName || ("parent" in site && site.parent !== parent?.localName)) continue;
      const location = ("attribute" in site ? element.attributes.get(site.attribute)?.value : leafText(element))?.trim();
      if (image && site.element === "MediaFile" && parent?.localName === "MultiMedia" && parent.attributes.get("Type")?.value === "Image") {
        references.push({ path, kind: site.kind, location: location ?? "", ...image(owner, location, root, parent) });
        continue;
      }
      if (!location) continue;
      const target = owner === undefined ? undefined : resolveReference(base, owner, location, site.root === "Res");
      references.push({ path, kind: site.kind, location, ...(target ? { target } : {}), ...("part" in site ? { part: site.part } : {}) });
    }
    for (const child of element.children) if (child.namespace === ofdNamespace) visit(child, element);
  }
}

/**
 * Archive acceptance follows the case-sensitive ST_Loc in tables 2, 18 and 19.
 * Only index filenames on a miss. The index never supplies file bytes or a reference target.
 * @param entries - Members of this package snapshot.
 * @returns A lookup shared across all resource parts in this inspection.
 */
function archiveImageLookup(entries: ReadonlyMap<string, Uint8Array>) {
  let names: Map<string, string[]> | undefined;
  /** @param name - Resolved member. @returns Comparison key for hints only. */
  const basename = (name: string) => name.slice(name.lastIndexOf("/") + 1).toLowerCase();

  /** @param owner - Synthetic owner under the resource BaseLoc.
   * @param location - MediaFile as written.
   * @param root - Resource declaration.
   * @param media - Owner of this specific image.
   * @returns Only an exact binding, otherwise an explanation for the report.
   */
  return function lookup(owner: string | undefined, location: string | undefined, root: SourceElement, media: SourceElement) {
    const id = media.attributes.get("ID")?.value ?? "未声明";
    const base = root.attributes.get("BaseLoc")?.value ?? "未声明";
    const declaration = "图像资源 " + id + "（BaseLoc=" + base + "，MediaFile=" + (location || "空") + "）";
    let target: string;
    try {
      if (!owner || !location) return { imageIssue: declaration + "缺少有效的包内地址。" };
      target = resolveSourceLocation(owner, location);
    } catch {
      return { imageIssue: declaration + "不能解析为有效的包内地址。" };
    }
    if (entries.has(target)) return { target };
    if (!names) {
      names = new Map();
      for (const path of entries.keys()) {
        if (path.endsWith("/")) continue;
        const key = basename(path), matches = names.get(key) ?? [];
        matches.push(path);
        names.set(key, matches);
      }
    }
    const matches = names.get(basename(target)) ?? [];
    const detail = matches.length === 1 ? "同名文件 " + matches[0] + " 与声明路径不符，不能据此认定为原图。"
      : matches.length ? "包内另有 " + matches.length + " 个同名文件，无法确定原图。" : "请核对原始资源。";
    return { imageIssue: declaration + "指向的文件 " + target + " 不存在。" + detail };
  };
}

/**
 * @param path - Resource file entry. @param root - Its `Res` root.
 * @returns A path inside the root's `BaseLoc` directory, so data files resolve against it.
 */
function resourceOwner(path: string, root: SourceElement): string | undefined {
  try { return resolveSourceLocation(path, `${root.attributes.get("BaseLoc")?.value ?? "."}/__asset__`); } catch { return undefined; }
}

/** @param element - Element that may hold a location. @returns Its text when it has no element children. */
function leafText(element: SourceElement): string | undefined {
  return element.children.some(child => child.namespace === ofdNamespace) ? undefined : element.text;
}

/**
 * @param base - Source graph. @param owner - Entry the location is relative to. @param location - Location as written.
 * @param resource - Whether it is a resource data file, which readers also look for elsewhere in its document folder.
 * @returns The actual member path, or undefined for a missing or external reference.
 */
function resolveReference(base: Pick<SourceBase, "entries">, owner: string, location: string, resource: boolean): string | undefined {
  let target: string;
  try { target = resolveSourceLocation(owner, location); } catch { return undefined; }
  return findSourceEntryPath(base.entries, target) ?? (resource ? findMisplacedSourceEntry(base.entries, target) : undefined);
}

import type { SourceBase } from "../../model/types";
import { ofdNamespace, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import type { ArchivePart, ArchiveFinding } from "../types";

/** @param value - Optional XML ID. @returns Canonical positive unit ID or zero. */
function unit(value?: string): number {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : 0;
}

/**
 * A page resource must have at least two direct placements on just that physical page.
 * Masks, nested references, templates and appearances cannot prove exclusive page ownership.
 * @param base - Physical document and page paths.
 * @param parts - Inspected XML parts.
 * @param paths - Reachable standard parts.
 * @returns Each eligible resource ID and the page which may own it.
 */
export function localAssets(base: SourceBase, parts: ReadonlyMap<string, ArchivePart>, paths: ReadonlySet<string>) {
  const pages = new Set(base.pages.map(page => page.path));
  const once = new Map<number, string>(), repeated = new Map<number, string>(), excluded = new Set<number>();
  for (const path of paths) {
    const root = parts.get(path)?.root;
    if (!root || !["Page", "PageAnnot", "Res"].includes(root.localName)) continue;
    const stack = [root];
    while (stack.length) {
      const node = stack.pop()!;
      for (const child of node.children) stack.push(child);
      for (const attr of ["ImageMask", "Substitution", "Mask"]) {
        if (node.attributes.has(attr)) excluded.add(unit(node.attributes.get(attr)?.value));
      }
      const id = unit(node.attributes.get("ResourceID")?.value);
      if (!id) continue;
      if (node.namespace !== ofdNamespace || !["ImageObject", "CompositeObject"].includes(node.localName)
        || !pages.has(path) || root.localName !== "Page" || (once.has(id) && once.get(id) !== path)) excluded.add(id);
      else if (once.has(id)) repeated.set(id, path);
      else once.set(id, path);
    }
  }
  for (const id of excluded) repeated.delete(id);
  return repeated;
}

/**
 * @param base - Actual document paths, independent of resource filenames.
 * @param parts - Resolved reference edges, including absolute file locations.
 * @param paths - Reachable standard parts.
 * @returns Misplaced mandatory declarations and separate scope recommendations.
 */
export function resourceFindings(base: SourceBase, parts: ReadonlyMap<string, ArchivePart>, paths: ReadonlySet<string>) {
  const local = localAssets(base, parts, paths);
  const misplaced: ArchiveFinding[] = [], shared: ArchiveFinding[] = [];
  const pageRefs = new Map<string, Set<string>>();
  for (const { path } of base.pages) {
    const edges = parts.get(path)?.references ?? [];
    pageRefs.set(path, new Set(edges.flatMap(edge => edge.kind === "资源" && edge.target ? [edge.target] : [])));
  }
  for (const owner of [...base.documents.keys(), ...base.pages.map(page => page.path)]) {
    const part = parts.get(owner);
    if (!part?.root) continue;
    const common = sourceChild(part.root, "CommonData") ?? part.root;
    const targets = new Map(part.references.filter(edge => edge.kind === "资源").map(edge => [edge.location, edge.target]));
    for (const ref of common.children) {
      if (!["PublicRes", "DocumentRes", "PageRes"].includes(ref.localName)) continue;
      const path = targets.get(ref.text.trim()), root = path && parts.get(path)?.root;
      if (!root || !path) continue;
      for (const group of root.children) for (const declaration of group.children) {
        const kind = declaration.localName, id = unit(declaration.attributes.get("ID")?.value);
        const asset = kind === "CompositeGraphicUnit" || (kind === "MultiMedia" && declaration.attributes.get("Type")?.value === "Image");
        const sharedPage = asset && local.get(id);
        const essential = ["Font", "ColorSpace"].includes(kind) ? "PublicRes" : "DocumentRes";
        const pageMatch = sharedPage === owner && ref.localName === "PageRes";
        const issue = { path, note: kind + " " + id + " 由 " + ref.localName + " 引用" };
        if (!pageMatch && ref.localName !== essential) misplaced.push(issue);
        const indexed = sharedPage && pageRefs.get(sharedPage)?.has(path);
        if (asset && (sharedPage ? !indexed || (!pageMatch && ref.localName !== "DocumentRes") : ref.localName !== "DocumentRes")) shared.push(issue);
      }
    }
  }
  return { misplaced, shared };
}

/** @param data - Packaged profile bytes. @param type - OFD component model.
 * @returns Whether profile length, data color space, signature and tag extents agree.
 */
export function profileMatches(data: Uint8Array | undefined, type: string): boolean {
  if (!data || data.length < 144) return false;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const model = type === "RGB" ? "RGB " : type.toUpperCase();
  if (view.getUint32(0) !== data.length || view.getUint32(36) !== 0x61637370
    || String.fromCharCode(...data.subarray(16, 20)) !== model) return false;
  const count = view.getUint32(128), end = 132 + count * 12;
  if (!count || end > data.length) return false;
  for (let pos = 132; pos < end; pos += 12) {
    const offset = view.getUint32(pos + 4), size = view.getUint32(pos + 8);
    if (offset % 4 || offset < end || size < 8 || offset + size > data.length) return false;
  }
  return true;
}

/** @param base - Binary payloads. @param part - Resource file. @param path - Its name.
 * @returns Declared color spaces without a matching local profile.
 */
export function profileFindings(base: SourceBase, part: ArchivePart, path: string): ArchiveFinding[] {
  const issues: ArchiveFinding[] = [];
  const profiles = new Map(part.references.filter(edge => edge.kind === "颜色配置").map(edge => [edge.location, edge.target]));
  for (const group of sourceChildren(part.root!, "ColorSpaces")) for (const space of sourceChildren(group, "ColorSpace")) {
    const location = space.attributes.get("Profile")?.value.trim(), file = location && profiles.get(location);
    if (!profileMatches(file ? base.entries.get(file) : undefined, space.attributes.get("Type")?.value ?? "")) {
      issues.push({ path, note: "颜色空间 " + space.attributes.get("ID")?.value + (location ? " 的 ICC 头、颜色模型或数据索引不匹配" : " 缺少 ICC 配置") });
    }
  }
  return issues;
}

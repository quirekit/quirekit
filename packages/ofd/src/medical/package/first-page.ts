import { resolveSourceLocation } from "../../preservation/archive";
import { parseSourceXml, sourceChild, sourceChildren } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";

/**
 * Identifies the actual first-page dependencies across template pages, XML resource lists and embedded binary assets.
 * @param entries - Package entries.
 * @param documentPath - Single document root.
 * @returns Physical prefix for a streaming reader.
 */
export function firstPageParts(entries: ReadonlyMap<string, Uint8Array>, documentPath: string): string[] {
  const xml = (path: string) => {
    const bytes = entries.get(path);
    if (!bytes) throw new Error("首页依赖缺失：" + path);
    return parseSourceXml(bytes, path).root;
  };
  const doc = xml(documentPath),
    common = sourceChild(doc, "CommonData"),
    pages = sourceChild(doc, "Pages");
  const first = pages && sourceChildren(pages, "Page")[0]?.attributes.get("BaseLoc")?.value;
  if (!common || !first) throw new Error("病历缺少首页。");
  const firstPage = resolveSourceLocation(documentPath, first),
    early = new Set(["OFD.xml", documentPath, firstPage]);
  const resources = new Set(
    [...sourceChildren(common, "PublicRes"), ...sourceChildren(common, "DocumentRes")].map((r) =>
      resolveSourceLocation(documentPath, r.text.trim())
    )
  );
  const templates = new Map(
    sourceChildren(common, "TemplatePage").map((t) => [
      t.attributes.get("ID")?.value,
      t.attributes.get("BaseLoc")?.value
    ])
  );
  const referenceNames = ["Font", "DrawParam", "ColorSpace", "ResourceID", "Relative", "Thumbnail"];
  const references = new Set<string>();
  const pageParts = [firstPage],
    seenPages = new Set<string>();
  while (pageParts.length) {
    const path = pageParts.pop()!;
    if (seenPages.has(path)) continue;
    seenPages.add(path);
    early.add(path);
    const stack = [xml(path)];
    while (stack.length) {
      const node = stack.pop()!;
      stack.push(...node.children);
      if (node.localName === "PageRes") resources.add(resolveSourceLocation(path, node.text.trim()));
      if (node.localName === "Template") {
        const target = templates.get(node.attributes.get("TemplateID")?.value);
        if (target) pageParts.push(resolveSourceLocation(documentPath, target));
      }
      for (const name of referenceNames) {
        const id = node.attributes.get(name)?.value;
        if (id) references.add(id);
      }
    }
  }
  const definitions = new Map<string, { node: SourceElement; path: string; base: string }>();
  for (const path of resources) {
    early.add(path);
    const res = xml(path),
      base = res.attributes.get("BaseLoc")?.value ?? ".";
    for (const group of res.children)
      for (const node of group.children) {
        const id = node.attributes.get("ID")?.value;
        if (id) definitions.set(id, { node, path, base });
      }
  }
  // Set iteration also visits dependencies discovered in composite units and inherited drawing parameters.
  for (const id of references) {
    const def = definitions.get(id);
    if (!def) continue;
    const stack = [def.node];
    while (stack.length) {
      const node = stack.pop()!;
      stack.push(...node.children);
      for (const name of referenceNames) {
        const ref = node.attributes.get(name)?.value;
        if (ref) references.add(ref);
      }
      if (["FontFile", "MediaFile", "Profile"].includes(node.localName)) {
        const file = node.text.trim(),
          loc = resolveSourceLocation(def.path, file.startsWith("/") ? file : def.base + "/" + file);
        if (!entries.has(loc)) throw new Error("缺少首页资源：" + loc);
        early.add(loc);
      }
    }
  }
  return [...early];
}

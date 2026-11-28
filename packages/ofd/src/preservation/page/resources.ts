import { resolveSourceLocation } from "../archive";
import type { IndexedSourceObject, SourceBase } from "../model/types";
import { parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceEdit, SourceElement } from "../xml/types";
import { relativeSourceLocation, sourcePrefix } from "./copy";

const references = [
  "ResourceID",
  "Font",
  "DrawParam",
  "ColorSpace",
  "ImageMask",
  "Substitution",
  "Thumbnail"
];

/**
 * Makes the page-local resource files that moved drawings reference visible to their target page by declaring them as
 * document resources. A page cannot name another page's file without leaving its own directory (`..`), which package
 * verification rejects; from the Document every page directory is below it. Files are referenced, never copied, so
 * every resource keeps its single declaration and ID.
 * @param base - Current source graph.
 * @param moved - Drawings leaving their pages.
 * @param targetPath - Target page entry.
 * @returns Insertions of DocumentRes declarations in the owning Document's original coordinates.
 */
export function sourceMovedResources(
  base: SourceBase,
  moved: readonly IndexedSourceObject[],
  targetPath: string
): SourceEdit[] {
  const ids = new Set<string>();
  for (const entry of moved) {
    collectReferences(entry.element, ids);
  }

  const documentPath = moved[0]!.object.documentPath;
  const common = sourceChild(base.xml.get(documentPath)!.root, "CommonData");
  const shared = new Set<string>();

  for (const name of ["PublicRes", "DocumentRes"]) {
    for (const node of common ? sourceChildren(common, name) : []) {
      declaredIds(base, resolveSourceLocation(documentPath, node.text.trim()), shared);
    }
  }

  const target = base.xml.get(targetPath)!.root;
  const present = new Set([
    ...sourceChildren(target, "PageRes").map(node =>
      resolveSourceLocation(targetPath, node.text.trim())
    ),
    ...["PublicRes", "DocumentRes"]
      .flatMap(name => (common ? sourceChildren(common, name) : []))
      .map(node => resolveSourceLocation(documentPath, node.text.trim()))
  ]);
  const needed: string[] = [];

  for (const pagePath of new Set(moved.map(entry => entry.object.pagePath))) {
    for (const node of sourceChildren(base.xml.get(pagePath)!.root, "PageRes")) {
      const path = resolveSourceLocation(pagePath, node.text.trim());
      if (present.has(path) || needed.includes(path)) {
        continue;
      }

      const declared = new Set<string>();
      declaredIds(base, path, declared);

      if ([...declared].some(id => ids.has(id) && !shared.has(id))) {
        needed.push(path);
      }
    }
  }
  if (!needed.length || !common) {
    return [];
  }
  // CommonData order: MaxUnitID, PageArea, PublicRes*, DocumentRes*, TemplatePage*, DefaultCS?.
  const resources = [
    ...sourceChildren(common, "PublicRes"),
    ...sourceChildren(common, "DocumentRes")
  ]
    .sort((a, b) => a.outerEnd - b.outerEnd)
    .at(-1);
  const position =
    resources?.outerEnd ??
    common.children.find(
      node => node.localName === "TemplatePage" || node.localName === "DefaultCS"
    )?.outerStart ??
    common.closeAt;
  const prefix = sourcePrefix(common);
  return [
    {
      start: position,
      end: position,
      value: needed
        .map(
          path =>
            `<${prefix}DocumentRes>${relativeSourceLocation(documentPath, path)}</${prefix}DocumentRes>`
        )
        .join("")
    }
  ];
}

/**
 * Collects resource IDs referenced by a drawing subtree.
 * @param element - Drawing element.
 * @param ids - Referenced resource IDs to populate.
 */
function collectReferences(element: SourceElement, ids: Set<string>): void {
  for (const name of references) {
    const value = element.attributes.get(name)?.value;
    if (value) {
      for (const id of value.trim().split(/\s+/u)) {
        ids.add(id);
      }
    }
  }
  for (const child of element.children) {
    collectReferences(child, ids);
  }
}

/**
 * Collects IDs declared by one resource file, ignoring missing entries the scene reader reports.
 * @param base - Current source graph.
 * @param path - Resource entry.
 * @param ids - Declared IDs to populate.
 */
function declaredIds(base: SourceBase, path: string, ids: Set<string>): void {
  const bytes = base.entries.get(path);
  if (!bytes) {
    return;
  }

  const pending = [parseSourceXml(bytes, path).root];

  while (pending.length) {
    const node = pending.pop()!;
    const id = node.attributes.get("ID")?.value;

    if (id) {
      ids.add(id);
    }

    pending.push(...node.children);
  }
}

/**
 * Finds where a new PageRes declaration goes: the standard page order is Template*, PageRes*, Area?, Content?.
 * Existing children are never reordered, so a page whose own children are out of order keeps them.
 * @param page - Page root element.
 * @returns Original offset after the last template reference or page resource.
 */
export function sourcePageResInsertAt(page: SourceElement): number {
  return (
    [...sourceChildren(page, "Template"), ...sourceChildren(page, "PageRes")]
      .sort((a, b) => a.outerEnd - b.outerEnd)
      .at(-1)?.outerEnd ?? page.contentAt
  );
}

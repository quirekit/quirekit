import { resolveSourceLocation } from "../archive";
import { OFDSourceError } from "../error";
import type { SourceBase, IndexedSourceObject } from "../model/types";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import type { SourceResource } from "./types";

const cache = new WeakMap<SourceBase, Map<string, ReadonlyMap<string, SourceResource>>>();

/**
 * Reads declarations without copying binary assets or interpreting drawing geometry.
 * @param base - Retained source graph.
 * @param entry - Object determining resource scope.
 * @param pageRoot - Root of a page not held in the graph, such as a template page; the graph's page otherwise.
 * @returns Page-visible resource identities.
 */
export function sourceResources(
  base: SourceBase,
  entry: IndexedSourceObject,
  pageRoot?: SourceElement
): ReadonlyMap<string, SourceResource> {
  let pages = cache.get(base);
  if (!pages) {
    pages = new Map();
    cache.set(base, pages);
  }

  const pagePath = entry.object.pagePath;
  const found = pages.get(pagePath);

  if (found) {
    return found;
  }

  const documentPath = entry.object.documentPath;
  const common = sourceChild(base.xml.get(documentPath)!.root, "CommonData");
  const page = pageRoot ?? base.xml.get(pagePath)!.root;
  const paths = [
    ...(common
      ? [...sourceChildren(common, "PublicRes"), ...sourceChildren(common, "DocumentRes")].map(
          node => resolveSourceLocation(documentPath, node.text.trim())
        )
      : []),
    ...sourceChildren(page, "PageRes").map(node =>
      resolveSourceLocation(pagePath, node.text.trim())
    )
  ];
  const result = new Map<string, SourceResource>();

  for (const path of new Set(paths)) {
    const data = base.entries.get(path);
    if (!data) {
      throw new OFDSourceError(`Missing resource: ${path}`);
    }

    const root = parseSourceXml(data, path).root;

    if (root.namespace !== ofdNamespace || root.localName !== "Res") {
      throw new OFDSourceError("Invalid resource dictionary.");
    }

    const assetBase = resolveSourceLocation(
      path,
      `${root.attributes.get("BaseLoc")?.value ?? "."}/__asset__`
    );

    for (const group of root.children) {
      for (const node of group.children) {
        if (node.namespace !== ofdNamespace) {
          continue;
        }

        const value = node.attributes.get("ID")?.value;
        const id = value && String(Number(value));

        if (!id || !Number.isSafeInteger(Number(id)) || Number(id) <= 0 || result.has(id)) {
          throw new OFDSourceError("Ambiguous resource identity.");
        }

        result.set(id, { path, base: assetBase, node });
      }
    }
  }

  pages.set(pagePath, result);
  return result;
}

/**
 * Resolves the native image asset, without changing or guessing its media format.
 * @param base - Source graph.
 * @param key - Image object identity.
 * @returns Asset path and declaration.
 */
export function sourceImageResource(base: SourceBase, key: string) {
  const entry = base.objects.get(key);
  if (!entry || entry.object.kind !== "ImageObject") {
    throw new OFDSourceError("Expected a native image object.");
  }

  const id = entry.element.attributes.get("ResourceID")?.value;
  const resource = id && sourceResources(base, entry).get(String(Number(id)));
  const location =
    resource &&
    resource.node.localName === "MultiMedia" &&
    sourceChild(resource.node, "MediaFile")?.text.trim();

  if (!resource || !location) {
    throw new OFDSourceError("Missing image resource.");
  }

  const path = resolveSourceLocation(resource.base, location);
  const data = base.entries.get(path);

  if (!data) {
    throw new OFDSourceError("Missing image asset.");
  }
  return { entry, resource, path, data };
}

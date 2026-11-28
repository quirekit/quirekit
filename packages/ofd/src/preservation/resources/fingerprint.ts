import { digestOFDBytes, digestOFDText } from "../../resources/digest";
import { resolveSourceLocation } from "../archive";
import { OFDSourceError } from "../error";
import type { IndexedSourceObject, SourceBase } from "../model/types";
import { sourcePageTemplateEntry } from "../page-template/read";
import { parseSourceXml, sourceChild } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import { sourceResources } from "./read";
import type { SourceResource } from "./types";

const referenceAttributes = new Set([
  "Font",
  "ResourceID",
  "DrawParam",
  "ColorSpace",
  "Relative",
  "Mask",
  "Substitution"
]);

const assets = new Set(["FontFile", "MediaFile", "Profile"]);
const digests = new WeakMap<Uint8Array, string>();

/**
 * Computes content evidence without hashing neighbouring objects or unrelated resources.
 * @param base - Effective source graph.
 * @param key - Object identity.
 * @param independentPlacement - Whether outer Boundary/CTM are independent of its semantic content.
 * @returns Stable SHA-256 evidence; this is not a signature verification result.
 */
export function sourceObjectFingerprint(
  base: SourceBase,
  key: string,
  independentPlacement: boolean
): string {
  const entry = base.objects.get(key);
  if (!entry) {
    throw new OFDSourceError("Unknown fingerprint object.");
  }
  return evidence(
    base,
    entry.object.documentPath,
    sourceResources(base, entry),
    entry.element,
    independentPlacement,
    true
  );
}

/**
 * Computes the same content evidence for a whole template page: its drawings and the resources they reference.
 * @param base - Effective source graph.
 * @param documentPath - Owning Document entry.
 * @param id - Template ID.
 * @returns Stable SHA-256 evidence, or undefined when the template or its content entry is missing.
 */
export function sourcePageTemplateFingerprint(
  base: SourceBase,
  documentPath: string,
  id: string
): string | undefined {
  const path = sourcePageTemplateEntry(base, documentPath, id);
  const data = path && base.entries.get(path);

  if (!path || !data) {
    return undefined;
  }

  const root = parseSourceXml(data, path).root;
  const resources = sourceResources(
    base,
    { object: { documentPath, pagePath: path } } as IndexedSourceObject,
    root
  );
  return evidence(base, documentPath, resources, root, false, false);
}

/**
 * @param base - Effective source graph.
 * @param documentPath - Owning Document entry.
 * @param resources - Visible resources.
 * @param element - Hashed drawing or page.
 * @param independentPlacement - Ignore its outer Boundary/CTM.
 * @param withParents - Include enclosing layer, block and content attributes.
 * @returns SHA-256 over normalized XML, enclosing attributes and referenced resources and assets.
 */
function evidence(
  base: SourceBase,
  documentPath: string,
  resources: ReadonlyMap<string, SourceResource>,
  element: SourceElement,
  independentPlacement: boolean,
  withParents: boolean
): string {
  const visited = new Set<string>();
  const dependencies: unknown[] = [];
  const drawing = encode(element, independentPlacement);
  const parents: unknown[] = [];

  for (let parent = withParents ? element.parent : undefined; parent; parent = parent.parent) {
    if (!["Layer", "PageBlock", "Content"].includes(parent.localName)) {
      break;
    }
    parents.push(attributes(parent, false));
    references(parent);
  }

  const common = sourceChild(base.xml.get(documentPath)!.root, "CommonData");
  const defaultCS = common && sourceChild(common, "DefaultCS")?.text.trim();

  if (defaultCS) {
    dependency(defaultCS);
  }
  return digestOFDText(JSON.stringify([drawing, parents, dependencies]));

  /**
   * @param node - Drawing or resource node.
   * @param placement - Ignore only this node's outer geometry.
   * @param assetBase - Resource-relative asset base.
   * @returns Normalized XML content.
   */
  function encode(node: SourceElement, placement = false, assetBase?: string): unknown {
    references(node);
    if (assetBase && assets.has(node.localName)) {
      const path = resolveSourceLocation(assetBase, node.text.trim());
      const data = base.entries.get(path);

      if (!data) {
        throw new OFDSourceError(`Missing evidence asset: ${path}`);
      }

      let digest = digests.get(data);

      if (!digest) {
        digest = digestOFDBytes(data);
        digests.set(data, digest);
      }

      dependencies.push([path, digest]);
    }
    return [
      node.namespace,
      node.localName,
      attributes(node, placement),
      node.text,
      node.children.map(child => encode(child, false, assetBase))
    ];
  }
  /**
   * @param node - Node carrying numeric resource references.
   */
  function references(node: SourceElement): void {
    for (const [name, attribute] of node.attributes) {
      if (referenceAttributes.has(name)) {
        dependency(attribute.value);
      }
    }
  }
  /**
   * @param value - Scoped numeric resource identity.
   */
  function dependency(value: string): void {
    const id = String(Number(value));
    if (visited.has(id)) {
      return;
    }
    if (visited.size >= 4096) {
      throw new OFDSourceError("Object resource evidence exceeds its limit.");
    }

    visited.add(id);
    const resource = resources.get(id);

    if (!resource) {
      throw new OFDSourceError(`Unresolved evidence resource: ${value}`);
    }

    dependencies.push([resource.path, encode(resource.node, false, resource.base)]);
  }
}

/**
 * @param node - XML node.
 * @param placement - Whether outer geometry belongs to host placement.
 * @returns Canonically ordered attributes, independent of namespace prefix declarations.
 */
function attributes(node: SourceElement, placement: boolean): readonly (readonly string[])[] {
  return [...node.attributes]
    .filter(
      ([name]) =>
        name !== "xmlns" &&
        !name.startsWith("xmlns:") &&
        !(placement && (name === "Boundary" || name === "CTM"))
    )
    .map(([name, attribute]) => [name, attribute.value])
    .sort((left, right) => (left[0]! < right[0]! ? -1 : left[0]! > right[0]! ? 1 : 0));
}

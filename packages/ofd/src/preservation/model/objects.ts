import { OFDSourceError } from "../error";
import { ofdNamespace, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import type { OFDSourcePage, OFDSourceObjectKind } from "../types";
import { parseSourceBoundary } from "./boundary";
import { parseSourceMatrix } from "./matrix";
import { indexSourceText } from "../text/indexing";
import type { IndexedSourceObject } from "./types";

const kinds = new Set(["TextObject", "PathObject", "ImageObject", "CompositeObject"]);

/**
 * Indexes only page drawing objects; nested opaque data is never interpreted as content.
 * @param root - Page root.
 * @param page - Owning page metadata.
 * @param restrictions - Inherited content editing restrictions.
 * @param objects - Source object index to populate.
 */
export function indexSourceObjects(
  root: SourceElement,
  page: OFDSourcePage,
  restrictions: readonly string[],
  objects: Map<string, IndexedSourceObject>
): void {
  const content = sourceChild(root, "Content");
  if (!content) {
    return;
  }
  for (const layer of sourceChildren(content, "Layer")) {
    visit(layer);
  }

  /**
   * Traverses only the standard grouping grammar within the page coordinate space.
   * @param group - Layer or PageBlock.
   */
  function visit(group: SourceElement): void {
    for (const node of group.children) {
      if (node.namespace !== ofdNamespace) {
        continue;
      }
      if (node.localName === "PageBlock") {
        visit(node);
        continue;
      }
      if (!kinds.has(node.localName)) {
        continue;
      }

      const id = node.attributes.get("ID")?.value;
      // Anonymous drawings and drawings without a valid Boundary (missing, or with a negative extent) remain in the
      // source and preview; they cannot be safe mutation targets.
      const attribute = node.attributes.get("Boundary");

      if (!id || !attribute || !validBoundary(attribute.value)) {
        continue;
      }

      const key = JSON.stringify([page.documentPath, page.path, id]);

      if (objects.has(key)) {
        // A document with duplicate IDs is read-only already; its first object with the ID is the indexed one.
        if (restrictions.length) {
          continue;
        }
        throw new OFDSourceError(`Duplicate source object: ${id}`);
      }

      const transformRestrictions = [...restrictions];

      if (sourceChild(node, "Clips")) {
        transformRestrictions.push("Clips require coordinated object-space transformation.");
      }
      if (sourceChild(node, "Border")) {
        transformRestrictions.push("Border requires coordinated object-space transformation.");
      }

      objects.set(key, {
        attribute,
        element: node,
        object: Object.freeze({
          key,
          id,
          kind: node.localName as OFDSourceObjectKind,
          documentPath: page.documentPath,
          pagePath: page.path,
          pageId: page.id,
          boundary: parseSourceBoundary(attribute.value),
          ctm: parseSourceMatrix(node.attributes.get("CTM")?.value),
          editable: restrictions.length === 0,
          transformable: transformRestrictions.length === 0,
          transformRestrictions: Object.freeze(transformRestrictions),
          ...(node.localName === "TextObject" ? { text: indexSourceText(node, restrictions) } : {}),
          restrictions: Object.freeze([...restrictions])
        })
      });
    }
  }
}

/**
 * Rejects ambiguous standard IDs across the parsed portion of one document. Layers are found by their place in the
 * page, never by ID, so producers' layer IDs that are not positive or that repeat on every page are tolerated; a layer
 * ID that another element also uses is still ambiguous.
 * @param root - Parsed document or page root.
 * @param seen - IDs of other elements already encountered in this document.
 * @param layers - Valid layer IDs already encountered in this document.
 */
export function collectSourceIds(
  root: SourceElement,
  seen: Set<string>,
  layers: Set<string> = new Set()
): void {
  // A retained entry keeps its parsed root, so its IDs are validated once and only merged afterwards.
  let own = ownIds.get(root);

  if (!own) {
    own = { ids: new Set(), layers: new Set() };
    collectTree(root, own.ids, own.layers);
    ownIds.set(root, own);
  }
  for (const id of own.ids) {
    if (seen.has(id) || layers.has(id)) {
      throw new OFDSourceError(`Duplicate OFD ID: ${id}`);
    }
    seen.add(id);
  }
  for (const id of own.layers) {
    if (seen.has(id)) {
      throw new OFDSourceError(`Duplicate OFD ID: ${id}`);
    }
    layers.add(id);
  }
}

/** Normalized IDs of each parsed entry root: layers apart from other elements. */
const ownIds = new WeakMap<
  SourceElement,
  { readonly ids: Set<string>; readonly layers: Set<string> }
>();

/**
 * @param root - Element subtree.
 * @param seen - Other elements' IDs, extended in place.
 * @param layers - Layer IDs, extended in place.
 */
function collectTree(root: SourceElement, seen: Set<string>, layers: Set<string>): void {
  if (root.namespace !== ofdNamespace) {
    return;
  }

  const id = root.attributes.get("ID")?.value;
  const valid =
    id !== undefined && /^\d+$/u.test(id) && Number.isSafeInteger(Number(id)) && Number(id) > 0;

  if (id !== undefined && root.localName === "Layer") {
    if (valid) {
      if (seen.has(String(Number(id)))) {
        throw new OFDSourceError(`Duplicate OFD ID: ${id}`);
      }
      layers.add(String(Number(id)));
    }
  } else if (id !== undefined) {
    if (!valid) {
      throw new OFDSourceError(`Invalid OFD ID: ${id}`);
    }

    const normalized = String(Number(id));

    if (seen.has(normalized) || layers.has(normalized)) {
      throw new OFDSourceError(`Duplicate OFD ID: ${id}`);
    }

    seen.add(normalized);
  }
  for (const child of root.children) {
    collectTree(child, seen, layers);
  }
}

/**
 * @param value - Boundary attribute.
 * @returns Whether it parses as a finite box with non-negative extent.
 */
function validBoundary(value: string): boolean {
  try {
    parseSourceBoundary(value);
    return true;
  } catch {
    return false;
  }
}

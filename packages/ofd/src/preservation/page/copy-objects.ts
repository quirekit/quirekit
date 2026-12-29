import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { sourceImageResource, sourceResources } from "../resources/read";
import { editableSourceDocument, nextSourceObjectId } from "../structure/documents";
import { applySourceEdits } from "../xml/edits";
import { ofdNamespace, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceEdit } from "../xml/types";
import { copySourceElement, sourceNamespaceScope } from "./copy";
import { sourceMovedResources } from "./resources";
import type { OFDCopyObjectsChange } from "./types";

/**
 * Copies drawings onto a page of the same document under new IDs, keeping their XML and resources, so
 * the copies look exactly like the originals. Coordinates are page-space; callers reposition copies with field changes.
 * @param base - Current source graph.
 * @param change - Validated copy intent.
 * @param entries - Transaction-owned archive entries.
 */
export function copySourceObjects(
  base: SourceBase,
  change: OFDCopyObjectsChange,
  entries: Map<string, Uint8Array>
): void {
  if (
    !Array.isArray(change.keys) ||
    !change.keys.length ||
    change.keys.length > 10_000 ||
    new Set(change.keys).size !== change.keys.length ||
    !Array.isArray(change.ids) ||
    change.ids.length !== change.keys.length ||
    new Set(change.ids).size !== change.ids.length
  ) {
    throw new OFDSourceError("Invalid object copy.");
  }

  const target = base.pages.find(page => page.path === change.targetPagePath);

  if (!target) {
    throw new OFDSourceError("Unknown physical page.");
  }

  const document = editableSourceDocument(base, target.documentPath);
  const first = nextSourceObjectId(base, target.documentPath);
  const copied = change.keys.map((key, index) => {
    const entry = base.objects.get(key);
    const id = Number(change.ids[index]);

    if (
      !entry ||
      !entry.object.editable ||
      entry.object.documentPath !== target.documentPath ||
      !Number.isSafeInteger(id) ||
      id < first ||
      id > 0xffffffff ||
      String(id) !== change.ids[index] ||
      !entry.element.attributes.get("ID")
    ) {
      throw new OFDSourceError("Copied objects require editable drawings and new IDs.");
    }
    return entry;
  });
  const references = copied.filter(entry => entry.object.kind === "ImageObject" || entry.object.kind === "CompositeObject");
  const owner = references[0]?.element.parent;
  const layer = owner && change.afterKey === undefined ? { parent: owner, after: undefined } : destinationLayer(base, change);
  for (const entry of references) {
    // A resource instance keeps its page scope and inherited drawing parameters.
    // Only duplicate the placement. Its asset and the IDs in the resource stay unique.
    if (entry.object.pagePath !== target.path || entry.element.parent !== layer.parent) {
      throw new OFDSourceError("Referenced drawings require their original page and parent.");
    }
    const children = [...entry.element.children];
    for (const child of children) {
      if (child.attributes.has("ID") || child.localName === "Actions") {
        throw new OFDSourceError("Cannot duplicate nested identities or actions.");
      }
      for (const nested of child.children) children.push(nested);
    }
    const id = entry.element.attributes.get("ResourceID")?.value;
    if (entry.object.kind === "ImageObject") {
      const { resource } = sourceImageResource(base, entry.object.key);
      if (resource.node.attributes.get("Type")?.value !== "Image") throw new OFDSourceError("Invalid image resource.");
    } else {
      const unit = sourceResources(base, entry).get(String(Number(id)))?.node;
      if (unit?.localName !== "CompositeGraphicUnit" || !sourceChild(unit, "Content")) {
        throw new OFDSourceError("Missing composite resource.");
      }
    }
  }
  if (owner && copied.some(entry => entry.element.parent !== owner)) {
    throw new OFDSourceError("Referenced drawings cannot be mixed across parents.");
  }
  const scope = sourceNamespaceScope(layer.parent);
  // The copy keeps every byte but its ID; namespace declarations, if any, follow the start tag's attributes.
  const xml = copied
    .map((entry, index) => {
      const text = copySourceElement(
        base.xml.get(entry.object.pagePath)!.text,
        entry.element,
        scope
      );
      const id = entry.element.attributes.get("ID")!;
      return applySourceEdits(text, [
        {
          start: id.start - entry.element.outerStart,
          end: id.end - entry.element.outerStart,
          value: change.ids[index]!
        }
      ]);
    })
    .join("");
  const page = base.xml.get(target.path)!;
  const foreign = copied.filter(entry => entry.object.pagePath !== target.path);
  const declarations = foreign.length ? sourceMovedResources(base, foreign, target.path) : [];
  const edits: SourceEdit[] = [];

  if (layer.after) {
    edits.push({ start: layer.after.outerEnd, end: layer.after.outerEnd, value: xml });
  } else if (layer.parent.selfClosing) {
    edits.push({
      start: layer.parent.insertAt,
      end: layer.parent.outerEnd,
      value: `>${xml}</${layer.parent.name}>`
    });
  } else {
    edits.push({ start: layer.parent.closeAt, end: layer.parent.closeAt, value: xml });
  }

  entries.set(target.path, new TextEncoder().encode(applySourceEdits(page.text, edits)));
  const maxNode = sourceChild(sourceChild(document, "CommonData")!, "MaxUnitID")!;
  const maximum = Math.max(...change.ids.map(Number));
  entries.set(
    target.documentPath,
    new TextEncoder().encode(
      applySourceEdits(base.xml.get(target.documentPath)!.text, [
        { start: maxNode.contentAt, end: maxNode.closeAt, value: String(maximum) },
        ...declarations
      ])
    )
  );
}

/**
 * Resolves where copies are inserted: after an anchor on the target page, or at the end of its first body layer.
 * @param base - Current source graph.
 * @param change - Copy intent.
 * @returns Parent element and optional preceding drawing.
 */
function destinationLayer(base: SourceBase, change: OFDCopyObjectsChange) {
  if (change.afterKey !== undefined) {
    const anchor = base.objects.get(change.afterKey);
    if (!anchor || anchor.object.pagePath !== change.targetPagePath || !anchor.element.parent) {
      throw new OFDSourceError("Copy anchor must be a drawing on the target page.");
    }
    return { parent: anchor.element.parent, after: anchor.element };
  }

  const content = sourceChild(base.xml.get(change.targetPagePath)!.root, "Content");
  const layer =
    content &&
    sourceChildren(content, "Layer").find(
      node =>
        node.namespace === ofdNamespace && (node.attributes.get("Type")?.value ?? "Body") === "Body"
    );

  if (!layer) {
    throw new OFDSourceError("Target page requires a body layer.");
  }
  return { parent: layer, after: undefined };
}

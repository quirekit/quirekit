import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { editableSourceDocument, nextSourceObjectId } from "../structure/documents";
import { applySourceEdits } from "../xml/edits";
import { ofdNamespace, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceEdit } from "../xml/types";
import { copySourceElement, sourceNamespaceScope } from "./copy";
import { sourceMovedResources } from "./resources";
import type { OFDCopyObjectsChange } from "./types";

/**
 * Copies text and path drawings onto a page of the same document under new IDs, keeping their XML and resources, so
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
      (entry.object.kind !== "TextObject" && entry.object.kind !== "PathObject") ||
      !Number.isSafeInteger(id) ||
      id < first ||
      String(id) !== change.ids[index] ||
      !entry.element.attributes.get("ID")
    ) {
      throw new OFDSourceError("Copied objects require editable text or paths and new IDs.");
    }
    return entry;
  });
  const layer = destinationLayer(base, change);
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

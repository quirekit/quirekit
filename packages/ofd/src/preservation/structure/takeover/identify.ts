import { OFDSourceError } from "../../error";
import type { SourceBase } from "../../model/types";
import { applySourceEdits, editSourceAttribute } from "../../xml/edits";
import { ofdNamespace, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceEdit, SourceElement } from "../../xml/types";
import { editableSourceDocument, nextSourceObjectId } from "../documents";
import type { OFDIdentifyObjectsChange } from "./types";

/** Page drawings the standard requires an ID on, which the editor addresses by it. */
const drawings = new Set([
  "TextObject",
  "PathObject",
  "ImageObject",
  "CompositeObject",
  "PageBlock"
]);

/**
 * Gives every page drawing of a Document that has no `ID` a new one above `MaxUnitID`, and raises `MaxUnitID`. Nothing
 * can refer to a drawing without an ID, so no reference changes; only pages holding such drawings are rewritten.
 * @param base - Current source graph.
 * @param change - Document to identify.
 * @param entries - Transaction-owned archive map.
 */
export function identifySourceObjects(
  base: SourceBase,
  change: OFDIdentifyObjectsChange,
  entries: Map<string, Uint8Array>
): void {
  const document = editableSourceDocument(base, change.documentPath);
  let next = nextSourceObjectId(base, change.documentPath);
  let assigned = 0;

  for (const page of base.pages.filter(item => item.documentPath === change.documentPath)) {
    const xml = base.xml.get(page.path)!;
    const edits: SourceEdit[] = [];
    // Phase 1: layers and page blocks in document order, so new IDs follow drawing order.
    const visit = (group: SourceElement) => {
      for (const node of group.children) {
        if (node.namespace !== ofdNamespace || !drawings.has(node.localName)) {
          continue;
        }
        if (!node.attributes.has("ID")) {
          editSourceAttribute(node, "ID", String(next++), edits);
          assigned++;
        }
        if (node.localName === "PageBlock") {
          visit(node);
        }
      }
    };
    const content = sourceChild(xml.root, "Content");

    for (const layer of content ? sourceChildren(content, "Layer") : []) {
      visit(layer);
    }
    if (edits.length) {
      entries.set(page.path, new TextEncoder().encode(applySourceEdits(xml.text, edits)));
    }
  }
  if (!assigned) {
    throw new OFDSourceError("Every page drawing already has an ID.");
  }
  // Phase 2: the Document declares the highest ID now in use.
  const max = sourceChild(sourceChild(document, "CommonData")!, "MaxUnitID")!;
  entries.set(
    change.documentPath,
    new TextEncoder().encode(
      applySourceEdits(base.xml.get(change.documentPath)!.text, [
        { start: max.contentAt, end: max.closeAt, value: String(next - 1) }
      ])
    )
  );
}

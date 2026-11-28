import type { OFDTextCode } from "../../model/types";
import type { IndexedSourceObject } from "../model/types";
import { editSourceAttribute } from "../xml/edits";
import { sourceChildren } from "../xml/parse";
import type { SourceEdit } from "../xml/types";
import { encodeSourceCdata, encodeSourceText } from "./codec";
import { sameOffsets } from "./placement";

/**
 * Saves changed text and prevents inherited coordinates from shifting untouched runs.
 * @param entry - Original object and lexical source.
 * @param changes - Changed runs keyed by original index.
 * @param edits - Original-coordinate patch collection.
 */
export function editSourceText(
  entry: IndexedSourceObject,
  changes: ReadonlyMap<number, OFDTextCode>,
  edits: SourceEdit[]
): void {
  const nodes = sourceChildren(entry.element, "TextCode");
  let previousX: number | undefined;
  let previousY: number | undefined;

  for (const [index, original] of entry.object.text!.codes.entries()) {
    const node = nodes[index]!;
    const code = changes.get(index) ?? original;
    // Expand an empty tag before attribute insertions at the same original delimiter offset.
    if (code.text !== original.text && !node.textRanges.length) {
      const content = encodeSourceText(code.text);
      edits.push({
        start: node.selfClosing ? node.insertAt : node.contentAt,
        end: node.contentAt,
        value: node.selfClosing ? `>${content}</${node.name}>` : content
      });
    }
    // Absent X/Y inherit the preceding generated run, which may itself have changed.
    const effectiveX = node.attributes.has("X") ? original.x : previousX;
    const effectiveY = node.attributes.has("Y") ? original.y : previousY;

    if (code.x !== effectiveX) {
      editSourceAttribute(node, "X", String(code.x), edits);
    }
    if (code.y !== effectiveY) {
      editSourceAttribute(node, "Y", String(code.y), edits);
    }

    previousX = code.x;
    previousY = code.y;

    if (!sameOffsets(original.deltaX, code.deltaX)) {
      editSourceAttribute(node, "DeltaX", code.deltaX?.join(" "), edits);
    }
    if (!sameOffsets(original.deltaY, code.deltaY)) {
      editSourceAttribute(node, "DeltaY", code.deltaY?.join(" "), edits);
    }
    if (code.text !== original.text) {
      for (const [part, range] of node.textRanges.entries()) {
        const replacement = part === 0 ? code.text : "";
        edits.push({
          ...range,
          value: range.cdata ? encodeSourceCdata(replacement) : encodeSourceText(replacement)
        });
      }
    }
  }
}

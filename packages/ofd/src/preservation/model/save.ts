import { editSourceText } from "../text/save";
import { editSourceGlyphs } from "../text/glyphs";
import { applySourceEdits, editSourceAttribute } from "../xml/edits";
import type { SourceEdit } from "../xml/types";
import { formatSourceBoundary } from "./boundary";
import type { SourceBase, SourceObjectChanges } from "./types";

/**
 * Produces changed entries by replacing only authorized source attribute intervals.
 * @param base - Original immutable source graph.
 * @param changes - Net field overrides relative to the original graph.
 * @returns Changed payloads keyed by package path.
 */
export function changedSourceEntries(
  base: SourceBase,
  changes: ReadonlyMap<string, SourceObjectChanges>
): Map<string, Uint8Array> {
  const groups = new Map<string, SourceEdit[]>();

  for (const [key, change] of changes) {
    const entry = base.objects.get(key)!;
    const { object, attribute, element } = entry;
    const edits = groups.get(object.pagePath) ?? [];

    if (change.boundary) {
      editSourceAttribute(
        element,
        "Boundary",
        formatSourceBoundary(attribute.value, object.boundary, change.boundary),
        edits
      );
    }
    if (change.ctm) {
      const matrix = change.ctm;
      let index = 0;
      const original = element.attributes.get("CTM")?.value;
      const value =
        original?.replace(/\S+/gu, token => {
          const position = index++;
          return object.ctm[position] === matrix[position] ? token : String(matrix[position]);
        }) ?? matrix.join(" ");
      editSourceAttribute(element, "CTM", value, edits);
    }
    if (change.textCodes) {
      editSourceText(entry, change.textCodes, edits);
    }
    if (change.readDirection !== undefined) {
      editSourceAttribute(element, "ReadDirection", String(change.readDirection), edits);
    }
    if (change.glyphs) {
      const counts = object.text!.codes.map(
        (code, index) => Array.from((change.textCodes?.get(index) ?? code).text).length
      );
      editSourceGlyphs(element, change.glyphs, counts, edits);
    }

    groups.set(object.pagePath, edits);
  }

  const entries = new Map<string, Uint8Array>();
  // Descending offsets preserve every yet-to-be-applied interval in original coordinates.
  for (const [path, edits] of groups) {
    const text = applySourceEdits(base.xml.get(path)!.text, edits);
    entries.set(path, new TextEncoder().encode(text));
  }
  return entries;
}

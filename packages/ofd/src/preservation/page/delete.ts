import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { applySourceEdits } from "../xml/edits";
import type { SourceEdit } from "../xml/types";
import type { OFDRemoveObjectsChange } from "./types";

/**
 * Deletes editable drawings from their pages without touching neighbouring bytes or shared resources.
 * @param base - Current source graph.
 * @param change - Validated removal intent.
 * @param entries - Transaction-owned archive entries.
 */
export function removeSourceObjects(
  base: SourceBase,
  change: OFDRemoveObjectsChange,
  entries: Map<string, Uint8Array>
): void {
  if (
    !Array.isArray(change.keys) ||
    !change.keys.length ||
    new Set(change.keys).size !== change.keys.length
  ) {
    throw new OFDSourceError("Invalid object removal.");
  }

  const edits = new Map<string, SourceEdit[]>();

  for (const key of change.keys) {
    const entry = base.objects.get(key);
    if (!entry || !entry.object.editable) {
      throw new OFDSourceError("Removed objects must be editable drawings.");
    }
    edits.set(entry.object.pagePath, [
      ...(edits.get(entry.object.pagePath) ?? []),
      { start: entry.element.outerStart, end: entry.element.outerEnd, value: "" }
    ]);
  }
  for (const [path, list] of edits) {
    entries.set(path, new TextEncoder().encode(applySourceEdits(base.xml.get(path)!.text, list)));
  }
}

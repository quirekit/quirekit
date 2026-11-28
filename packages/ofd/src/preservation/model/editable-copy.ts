import { OFDSourceError } from "../error";
import { applySourceEdits, editSourceAttribute } from "../xml/edits";
import type { SourceEdit } from "../xml/types";
import { readSourceBase } from "./read";
import type { SourceBase } from "./types";

/**
 * Prepares an ordinary OFD working revision, retaining the immutable archive baseline.
 * @param base - Declared archive source graph.
 * @returns Validated source with only its root DocType value changed.
 */
export function createEditableSourceBase(base: SourceBase): SourceBase {
  const root = base.xml.get("OFD.xml")!;
  const edits: SourceEdit[] = [];
  editSourceAttribute(root.root, "DocType", "OFD", edits);
  const entries = new Map(base.entries);
  entries.set("OFD.xml", new TextEncoder().encode(applySourceEdits(root.text, edits)));

  // Re-index against the new declaration before publishing. Independent signature,
  // permission and version restrictions must survive removal of the archive policy.
  const working = readSourceBase(base.original, entries, base);
  const restrictions = new Set([...working.documents.values()].flat());

  if (restrictions.size) {
    throw new OFDSourceError([...restrictions].join(" "));
  }
  return working;
}

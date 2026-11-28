import { ofdNamespace } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import type { ArchivePartEdits } from "./types";

/**
 * Records deletion of a complete element while retaining the surrounding XML.
 * @param part - Accumulated part edits and evidence.
 * @param element - Complete element in the retained XML.
 * @param clause - Clause for the change.
 * @param message - Description for the archive report.
 */
export function removeArchiveElement(part: ArchivePartEdits, element: SourceElement, clause: string, message: string): void {
  part.edits.push({ start: element.outerStart, end: element.outerEnd, value: "" });
  part.changes.push({ path: part.path, clause, message });
}

/**
 * Records evidence that prevents a strict archive from being declared.
 * @param part - Accumulated part edits and evidence.
 * @param clause - Clause needing further processing.
 * @param message - Description for the archive report.
 */
export function blockArchivePart(part: ArchivePartEdits, clause: string, message: string): void {
  part.blockers.push({ path: part.path, clause, message });
}

/**
 * Finds elements belonging to a private or unrecognized schema within a standard subtree.
 * @param root - Root to inspect.
 * @returns Whether the subtree contains elements outside the OFD namespace.
 */
export function hasForeignArchiveElements(root: SourceElement): boolean {
  return root.namespace !== ofdNamespace || root.children.some(hasForeignArchiveElements);
}

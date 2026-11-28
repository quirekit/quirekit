import type { Node as PMNode } from "@quirekit/pm";
import type { QuireLayoutSnapshot } from "@quirekit/view-engine";

/**
 * Reads the pagination-dependent text a rendered layout accepted.
 * @param snapshot - Latest rendered layout, or undefined before the first render.
 * @param document - Document the caller expects the layout to belong to.
 * @returns Accepted text by canonical source position, or null when the snapshot belongs to another document.
 */
export function readClassicEditorPaginationText(snapshot: QuireLayoutSnapshot | undefined, document: PMNode): ReadonlyMap<number, string> | null {
  if (snapshot === undefined || snapshot.state.pm.doc !== document) return null;
  return snapshot.paginationTextValues ?? new Map();
}

import type { NumberingCounted } from "@quirekit/numbering";
import type { Node as ProseMirrorNode } from "@quirekit/pm";

/**
 * Reads how Word counts a list paragraph from the pending change of its paragraph mark.
 *
 * The attributes belong to the revision package, which this package does not depend on.
 *
 * @param paragraph - List paragraph.
 * @returns Numbers the paragraph takes part in.
 */
export function resolveWordNumberingCounted(paragraph: ProseMirrorNode): NumberingCounted {
  const change = paragraph.attrs.wordParagraphRevision;
  if (change?.kind === "paragraph-mark-insertion") return "accepted";
  if (change?.kind !== "paragraph-mark-deletion") return "both";
  return change.insertion == null ? "original" : "none";
}

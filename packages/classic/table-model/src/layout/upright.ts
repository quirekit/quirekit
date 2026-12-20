import type { Node } from "@quirekit/pm";
import type { QuireTableFloatingPlacement, QuireTableSource } from "@quirekit/layout/table";

/** Placement of a body table in vertical text: anchored where its paragraph flow reaches it. */
const uprightPlacement: QuireTableFloatingPlacement = {
  horizontal: { reference: "text", offset: 0, alignment: null },
  vertical: { reference: "text", offset: 0, alignment: null },
  clearances: { top: 0, right: 0, bottom: 0, left: 0 },
  wrapMode: "around",
  allowOverlap: true,
  upright: true
};

/**
 * Reports whether a body table lies in a section whose text runs vertically. Word keeps such a
 * table horizontal at the start of the column where it stands; tables nested in cells follow their parent.
 *
 * @param doc - Document node.
 * @param position - Start of the table node.
 * @returns Whether the table stays upright in vertical text.
 */
export function isWordTableInVerticalSection(doc: Node, position: number): boolean {
  if (position < 0 || position > doc.content.size) return false;
  const resolved = doc.resolve(position);
  for (let depth = resolved.depth; depth > 0; depth--) {
    const node = resolved.node(depth);
    if (node.type.name === "wordTableCell") return false;
    if (node.type.name === "wordSection") return node.attrs.textDirection === "vertical-rl";
  }
  return false;
}

/**
 * Marks a table source as upright in vertical text, keeping an authored floating position.
 *
 * @param source - Normalized table source.
 * @returns Source whose placement keeps the table's physical orientation.
 */
export function applyWordTableUprightPlacement(source: QuireTableSource): QuireTableSource {
  return { ...source, floating: source.floating == null ? uprightPlacement : { ...source.floating, upright: true } };
}

/**
 * Lists the vertical sections of a document, so cached table layout changes with them.
 *
 * @param doc - Document node.
 * @returns Signature suffix, empty when no section is vertical.
 */
export function readWordVerticalSectionSignature(doc: Node): string {
  let signature = "";
  doc.forEach((section, _offset, index) => {
    if (section.type.name === "wordSection" && section.attrs.textDirection === "vertical-rl") signature += ":vertical-" + index;
  });
  return signature;
}

import type { QuireBlockLayoutInput } from "../../../layout/engine/block-types";
import type { QuireContainerInputRecord } from "../../../layout/cache/block/sequence";
import { dependsOnQuireSpacingNeighbours, type QuireChildSpanList } from "@quirekit/layout/block-flow";
import type { QuireContainerCollection, QuireContainerInputReuse } from "./types";
import type { Node as ProseMirrorNode } from "@quirekit/pm";
import { quireNeutralDocumentProfile } from "../../../document-profile/defaults";
import type { QuireProseMirrorBlockInputOptions } from "../types";
import type { QuireParagraphFormatting } from "../../../document-profile/types";

/**
 * Resolves the formatting of a neighbouring paragraph, which border grouping and contextual spacing compare.
 *
 * @param node - Container child, if any.
 * @param options - Paragraph model and style context.
 * @returns Effective formatting of a paragraph child, or undefined.
 */
export function readQuireNeighbourFormatting(node: ProseMirrorNode | null, options: QuireProseMirrorBlockInputOptions): QuireParagraphFormatting | undefined {
  if (!node?.isTextblock) return undefined;
  const model = options.paragraphModel ?? quireNeutralDocumentProfile.paragraphModel;
  return model.resolveParagraph(node, options.paragraphStyleContext ?? model.styleContext(options.state.doc),
    options.tableCellStyleLayer, options.insideTableCell);
}

/**
 * @param node - Container child, if any.
 * @param options - Paragraph model and style context.
 * @returns Whether the child's input depends on its neighbours: grouped borders or contextual spacing.
 */
export function dependsOnQuireNeighbours(node: ProseMirrorNode | null, options: QuireProseMirrorBlockInputOptions): boolean {
  const formatting = readQuireNeighbourFormatting(node, options);
  return formatting?.decoration?.groupKey !== undefined || dependsOnQuireSpacingNeighbours(formatting?.spacingContext);
}

/**
 * Reports whether a stable child that would be reused now carries a generated list marker.
 *
 * Markers are a document-level input keyed by paragraph start, so an unchanged
 * node can gain one. Positions inside dependent children are theirs to handle.
 *
 * @param collection - Current container collection.
 * @param record - Record of the previous collection.
 * @param reuse - Children the current collection would take from the record.
 * @returns Whether the record can no longer be trusted.
 */
export function gainsQuireContainerListMarker(collection: QuireContainerCollection, record: QuireContainerInputRecord,
  reuse: QuireContainerInputReuse): boolean {
  const markers = collection.options.wordNumberingMarkers;
  if (markers === undefined || markers.size === 0) return false;
  const { list } = record;
  const count = list.length;
  const start = collection.contentStart;
  const end = start + collection.node.content.size;
  // Current positions bounding the reused children on each side of the edit.
  const prefixEnd = reuse.prefix === 0 ? start : readChildEnd(list, reuse.prefix - 1) + reuse.prefixDelta;
  const suffixStart = reuse.suffix === 0 ? end : readChildStart(list, count - reuse.suffix) + reuse.suffixDelta;
  for (const position of markers.keys()) {
    if (position < start || position >= end) continue;
    const previous = position < prefixEnd ? position - reuse.prefixDelta
      : position >= suffixStart ? position - reuse.suffixDelta : undefined;
    if (previous === undefined) continue;
    const index = findChildStartingAt(list, previous);
    if (index !== -1 && list.origin(index).stable) return true;
  }
  return false;
}

/**
 * @param list - Children of the previous collection.
 * @param index - Child index.
 * @returns Document position before the child in the previous collection.
 */
export function readChildStart(list: QuireChildSpanList<QuireBlockLayoutInput>, index: number): number {
  const origin = list.origin(index);
  return origin.item.range.from + origin.positionDelta;
}

/**
 * @param list - Children of the previous collection.
 * @param index - Child index.
 * @returns Document position after the child in the previous collection.
 */
export function readChildEnd(list: QuireChildSpanList<QuireBlockLayoutInput>, index: number): number {
  const origin = list.origin(index);
  return origin.item.range.to + origin.positionDelta;
}

/**
 * @param list - Children of the previous collection, in source order.
 * @param position - Document position in the previous collection.
 * @returns Index of the child starting exactly there, or -1.
 */
function findChildStartingAt(list: QuireChildSpanList<QuireBlockLayoutInput>, position: number): number {
  let low = 0;
  let high = list.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const start = readChildStart(list, middle);
    if (start === position) return middle;
    if (start < position) low = middle + 1;
    else high = middle - 1;
  }
  return -1;
}

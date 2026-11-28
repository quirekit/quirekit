import type { QuireDocumentRange } from "@quirekit/renderer";
import {
  cloneQuireTextFragmentWithLazyCaretStops,
  type QuireTextFragment
} from "@quirekit/layout/text";
import type { QuireLayoutBox } from "./types";
import { markQuireTextFragmentsSortedByLineTop } from "@quirekit/layout/text";
import { rebaseQuireBlockOwnedId } from "../cache/block/relocation/identity";

/** Metadata for a layout box whose text fragments are shifted lazily. */
export interface QuireLazyShiftedTextFragments {
  /** Retained source fragments before the accumulated shift was applied. */
  readonly sourceFragments: readonly QuireTextFragment[];
  /** Accumulated vertical shift from source-flow coordinates to the current box. */
  readonly dy: number;
  /** Accumulated document-position shift from source ranges to current ranges. */
  readonly rangeDelta: number;
  /** Block id the source fragment ids are prefixed by, when the box now has another id. */
  readonly fromId?: string | undefined;
  /** Current block id replacing `fromId` in the fragment ids. */
  readonly toId?: string | undefined;
}

/** Non-enumerable layout-box slot used to avoid opening lazy text fragments. */
export const quireLazyShiftedTextFragmentsKey: unique symbol =
  Symbol("quireLazyShiftedTextFragments");

/**
 * Attaches lazy shifted text-fragment metadata to a layout box.
 *
 * @param box - Layout box that owns the lazy text fragments.
 * @param metadata - Source fragments and accumulated shift metadata.
 * @returns Nothing.
 */
export function attachQuireLazyShiftedTextFragments(
  box: QuireLayoutBox,
  metadata: QuireLazyShiftedTextFragments
): void {
  Object.defineProperty(box, quireLazyShiftedTextFragmentsKey, {
    value: metadata,
    enumerable: false,
    configurable: true
  });
}

/**
 * Reads lazy shifted text-fragment metadata from a layout box.
 *
 * @param box - Layout box to inspect.
 * @returns Lazy shifted metadata, or undefined when the box is eager.
 */
export function readQuireLazyShiftedTextFragments(
  box: QuireLayoutBox
): QuireLazyShiftedTextFragments | undefined {
  return (box as {
    readonly [quireLazyShiftedTextFragmentsKey]?:
      | QuireLazyShiftedTextFragments
      | undefined;
  })[quireLazyShiftedTextFragmentsKey];
}

/**
 * Resolves source fragments for a box without opening a lazy getter when present.
 *
 * @param box - Layout box to inspect.
 * @returns Source fragments and accumulated shift metadata, or undefined.
 */
export function resolveQuireLazyShiftedTextFragmentSource(
  box: QuireLayoutBox
): QuireLazyShiftedTextFragments | undefined {
  const metadata = readQuireLazyShiftedTextFragments(box);
  if (metadata !== undefined) {
    return metadata;
  }

  const sourceFragments = box.textFragments;
  return sourceFragments === undefined
    ? undefined
    : { sourceFragments, dy: 0, rangeDelta: 0 };
}

/**
 * Materializes all shifted text fragments for a lazy box.
 *
 * @param metadata - Source fragments and accumulated shift metadata.
 * @returns Shifted text fragments in current box coordinates.
 */
export function materializeQuireLazyShiftedTextFragments(
  metadata: QuireLazyShiftedTextFragments
): readonly QuireTextFragment[] {
  return markQuireTextFragmentsSortedByLineTop(metadata.sourceFragments.map((fragment) =>
    shiftQuireLazyTextFragment(metadata, fragment)
  ));
}

/**
 * Moves one source fragment of a lazy box to the box's current position and id.
 *
 * @param metadata - Accumulated shift and identity of the box.
 * @param fragment - One of its source fragments.
 * @returns The fragment as the box carries it.
 */
export function shiftQuireLazyTextFragment(
  metadata: QuireLazyShiftedTextFragments,
  fragment: QuireTextFragment
): QuireTextFragment {
  return shiftQuireTextFragment(
    fragment,
    metadata.dy,
    metadata.rangeDelta,
    metadata.fromId === undefined || metadata.toId === undefined
      ? fragment.id : rebaseQuireBlockOwnedId(fragment.id, metadata.fromId, metadata.toId)
  );
}

/**
 * Shifts one text fragment by vertical and document-position deltas.
 *
 * @param fragment - Source text fragment.
 * @param dy - Vertical offset to add.
 * @param rangeDelta - Document offset to add.
 * @param id - Id of the shifted fragment; defaults to the source id.
 * @returns Shifted text fragment.
 */
export function shiftQuireTextFragment(
  fragment: QuireTextFragment,
  dy: number,
  rangeDelta: number,
  id = fragment.id
): QuireTextFragment {
  return cloneQuireTextFragmentWithLazyCaretStops({
    source: fragment,
    id,
    range: shiftQuireDocumentRange(fragment.range, rangeDelta),
    rect: dy === 0
      ? fragment.rect
      : {
          ...fragment.rect,
          y: fragment.rect.y + dy
        },
    baseline: fragment.baseline + dy,
    caretStopRangeDelta: rangeDelta
  });
}

/**
 * Shifts a document range by a fixed delta.
 *
 * @param range - Range to shift.
 * @param delta - Document offset to add.
 * @returns Shifted document range.
 */
export function shiftQuireDocumentRange(
  range: QuireDocumentRange,
  delta: number
): QuireDocumentRange {
  if (delta === 0) {
    return range;
  }

  return {
    from: range.from + delta,
    to: range.to + delta
  };
}

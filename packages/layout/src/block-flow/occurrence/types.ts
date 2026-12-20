import type { QuireInlineSourceCapabilitySidecar } from "../../inline/source-capability";
import type { QuireInlineTextRun } from "../../inline";
import type { QuireTextFragment } from "../../text";
import type { QuireBlockFlowBox } from "../types";

/** Current document placement of the textblock a reflow service is asked about. */
export interface QuireBlockTextFlowPlacement {
  /** Absolute document position before the textblock node. */
  readonly from: number;
  /** Current block id, which fragment ids are prefixed by; defaults to the id the block was collected under. */
  readonly id?: string | undefined;
}

/** Paragraph shaping retained for replacements in repeated flow. */
export interface QuireBlockInlineOccurrenceReflow {
  /** Nominal row height used to project exclusions onto visual rows. */
  readonly lineHeight: number;
  /**
   * Reshapes evaluated inline replacements for one derived visual occurrence.
   *
   * @param replacements - Exact occurrence extents keyed by source anchor id.
   * @param placement - Current document placement of the textblock.
   * @returns Fresh runs and fragments in textblock-local coordinates.
   */
  readonly reflowInlineReplacements: (
    replacements: ReadonlyMap<string, QuireInlineOccurrenceReplacementExtent>,
    placement: QuireBlockTextFlowPlacement
  ) => QuireBlockInlineOccurrenceReflowResult;
}

/** Exact occurrence extent supplied for one semantic inline replacement. */
export interface QuireInlineOccurrenceReplacementExtent {
  /** Inline advance measured from the evaluated visible value. */
  readonly inlineSize: number;
  /** Block extent inherited from the evaluated value's line typography. */
  readonly blockSize: number;
  /** Optional distance from the replacement top edge to the shared line baseline. */
  readonly baselineOffset?: number | undefined;
}

/** Products reshaped together for one derived inline-field occurrence. */
export interface QuireBlockInlineOccurrenceReflowResult {
  /** Logical runs with occurrence-specific replacement extents. */
  readonly textRuns: readonly QuireInlineTextRun[];
  /** Fresh text fragments in textblock-local coordinates. */
  readonly textFragments: readonly QuireTextFragment[];
}

/** Block with optional measured inline content in a repeated story. */
export interface QuireBlockOccurrenceBox<Capability extends QuireInlineSourceCapabilitySidecar> extends QuireBlockFlowBox {
  /** Inline sources whose placement depends on the current occurrence. */
  readonly sourceCapabilities?: readonly Capability[];
  /** Reusable shaping for this block in its original coordinate system. */
  readonly textFlowReflow?: QuireBlockInlineOccurrenceReflow | undefined;
}

/** Coordinate translation provided by the owner of the retained block products. */
export interface QuireBlockOccurrenceTranslation<Box> {
  /** Move one complete sibling subtree, including its retained geometry. */
  readonly box: (box: Box, offset: { dx: number; dy: number }) => Box;
  /** Project local text fragments into the coordinates of their owning block. */
  readonly fragments: (fragments: readonly QuireTextFragment[], offset: { dx: number; dy: number }) => readonly QuireTextFragment[];
}

import type { QuireLayoutDocument } from "../../../layout/engine/types";
import type { QuireLayoutSnapshotViewGraphOptions } from "../../../layout/types";
import type { QuirePageBandStorySourceLayout } from "../page-bands";
import type { QuireWordDrawingTextStorySourceLayout } from "../word-drawing-text";
import type { QuirePageEndnoteSourceLayout, QuirePageFootnoteSourceLayout } from "../page-notes";
import type { QuireTextMeasurer } from "@quirekit/layout/text";
import type { QuirePageWrapFeedback } from "../page-wrap/types";

/** Infinite-flow layout plus view-graph authority allocated for one snapshot pass. */
export interface QuireInfiniteLayoutCompilation {
  /** Renderer-neutral block layout before page projection. */
  readonly document: QuireLayoutDocument;
  /** Canonical measured header/footer stories excluded from body pagination. */
  readonly pageBandSources: readonly QuirePageBandStorySourceLayout[];
  /** Canonical measured drawing-text stories excluded from body pagination. */
  readonly wordDrawingTextSources: readonly QuireWordDrawingTextStorySourceLayout[];
  /** Measured footnote bodies placed at the bottom of the page holding their reference. */
  readonly footnoteSources: readonly QuirePageFootnoteSourceLayout[];
  /** Measured end note bodies placed after the flow, present only for the flow ending the document. */
  readonly endnoteSources: readonly QuirePageEndnoteSourceLayout[];
  /** Canonical measurer shared by source and occurrence-specific field layout. */
  readonly textMeasurer: QuireTextMeasurer;
  /** View-graph version and performance contract owned by this pass. */
  readonly viewGraphOptions: QuireLayoutSnapshotViewGraphOptions;
  /** Space after the flow's last block, which the next section's leading space before collapses with. */
  readonly trailingSpacingAfter?: number | undefined;
}

/**
 * Refines body placement inside the current provider epoch without recollecting source.
 * @param compilation - Immutable baseline body and shared auxiliary sources.
 * @param reflow - Replaces body slots and bands using the same collected inputs and retained graph.
 * @returns Accepted body compilation; callbacks are consumed synchronously, never retained.
 */
export type QuireInfiniteLayoutBodyRefiner = (
  compilation: QuireInfiniteLayoutCompilation,
  reflow: (slots: QuirePageWrapFeedback) => QuireLayoutDocument
) => QuireInfiniteLayoutCompilation;

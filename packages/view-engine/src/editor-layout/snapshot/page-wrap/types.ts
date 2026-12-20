import type { QuireTextLineSlot } from "@quirekit/renderer";
import type { QuirePagePlacementRecords } from "@quirekit/layout/inline";
import type { QuireBlockFlowExclusionBand } from "../../../layout/engine/block-types";

/** One paragraph's page-derived physical shaping slots. */
export interface QuirePageWrapSlots {
  /** Ordered slots in paragraph-local CSS pixels. */
  readonly rows: readonly (readonly QuireTextLineSlot[])[];
  /** Complete slot dependency consumed by shape and block caches. */
  readonly signature: string;
}

/** Candidate slots keyed by the exact current paragraph source position. */
export type QuirePageWrapSlotMap = ReadonlyMap<number, QuirePageWrapSlots>;

/** A clipped exclusion and the source position that actually ended its column. */
export interface QuirePageWrapBand extends QuireBlockFlowExclusionBand {
  /** Last accepted source boundary when the exclusion extends below the column. */
  readonly endPosition?: number | undefined;
}

/** Accepted page geometry fed back into one body reflow. */
export interface QuirePageWrapFeedback {
  /** Slots of page-owned exclusions. */
  readonly slots: QuirePageWrapSlotMap;
  /** Page bands of paragraph-owned exclusions reaching past their page body, by source anchor id. */
  readonly bands: ReadonlyMap<string, QuirePageWrapBand>;
  /** Page positions of page-wrapped objects in the measured source. */
  readonly placements?: QuirePagePlacementRecords;
  /** Objects held at a page position because their placement cycles with their own wrap. */
  readonly pins?: QuirePagePlacementRecords;
}

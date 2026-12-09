import type { QuireRect } from "@quirekit/renderer";
import type { QuireInlineExclusionGeometry } from "../../inline/flow-region/exclusion-geometry";

/**
 * A positioned frame a block sits in: the block leaves the text flow, is placed inside its frame, and the following
 * siblings wrap around it. All lengths are CSS pixels in the containing flow's coordinates.
 */
export interface QuireBlockFrameSpec {
  /** Adjacent blocks with equal keys stack inside one frame. */
  readonly key: string;
  /** Horizontal placement inside the containing flow. */
  readonly horizontal: {
    /** Alignment of the frame in the flow, ignored when `offset` is set; `before` hangs a content-sized frame before the flow's start edge. */
    readonly align?: "start" | "center" | "end" | "before" | undefined;
    /** Distance of the frame from the flow's start edge. */
    readonly offset?: number | undefined;
    /** Frame width; absent sizes the frame to its single line of content. */
    readonly width?: number | undefined;
  };
  /** Distance of the frame below the flow position it is anchored at. */
  readonly offsetY: number;
  /** Frame height rule; absent follows the content. */
  readonly height?: { readonly value: number; readonly rule: "atLeast" | "exact" } | undefined;
  /** `around`: text may continue beside the frame; `band`: no text beside it. */
  readonly wrap: "around" | "band";
  /** Distance kept between the frame and wrapping text. */
  readonly clearance: { readonly inline: number; readonly block: number };
  /** Whether a line starting exactly at the frame's end still wraps beside it. */
  readonly holdsTouchingLine?: boolean | undefined;
}

/** Placement of a framed block in its flow: where it is anchored and which frame it stacks in. */
export interface QuireBlockFramePlacement {
  /** Frame identity shared by stacked blocks. */
  readonly key: string;
  /** Distance below the anchoring flow position. */
  readonly offsetY: number;
  /** Horizontal distance the block's text was moved to hang before the flow; absent when it was not moved. */
  readonly offsetX?: number | undefined;
}

/** Exclusion a framed block declares for the siblings that wrap around it. */
export interface QuireBlockFrameExclusion {
  /** Source identity of the exclusion. */
  readonly sourceAnchorId: string;
  /** Object identity of the exclusion. */
  readonly objectId: string;
  /** Clearance-expanded rectangle in the block's local coordinates. */
  readonly rect: QuireRect;
  /** Wrapping geometry. */
  readonly geometry: QuireInlineExclusionGeometry;
}

/** Block input fields read and written when a block is placed in a frame. */
export interface QuireFramedBlockInput {
  /** Block identity, used for the exclusion identity. */
  readonly id: string;
  /** Measured local text fragments. */
  readonly textFragments?: readonly { readonly rect: QuireRect; readonly lineHeight: number }[] | undefined;
  /** Minimum block extent. */
  readonly minHeight?: number | undefined;
  /** Exclusions the block declares for its siblings. */
  readonly localFlowExclusions?: readonly QuireBlockFrameExclusion[] | undefined;
  /** Reshaping service; a frame keeps its own lines, so it has none. */
  readonly textFlowReflow?: unknown;
  /** Placement in the containing flow. */
  readonly frame?: QuireBlockFramePlacement | undefined;
  /** Position-independent cache identity. */
  readonly layoutSignature?: string | undefined;
}

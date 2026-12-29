import type { QuireRect } from "@quirekit/renderer";
import type { QuireVerticalWritingMode } from "../../writing-mode/types";
import type { QuireBlockFlowBox } from "../types";
import type { QuireTextWarp } from "./warp/types";

/** A frame's position in one source-owned text flow. */
export interface QuireDrawingTextLink {
  /** Identity shared by frames in one text flow. */
  readonly chainId: string;
  /** Zero for the frame owning the story, increasing for continuations. */
  readonly sequence: number;
}

/** Common author and continuation declarations for resolving a drawing text flow. */
export interface QuireDrawingTextFlowFrame {
  /** Persisted story owned by the first frame, when present. */
  readonly storyId: string | null;
  /** Display order in the flow, when the frame can take part in continuation. */
  readonly textFlow?: QuireDrawingTextLink;
}

/** Ordered frame layout requests for one logical story. */
export interface QuireDrawingTextFlow<Frame> {
  /** Sole author story. */
  readonly storyId: string;
  /** Visible frames in text flow order. */
  readonly frames: readonly Frame[];
}

/** Local geometry used when a drawing receives its measured story. */
export interface QuireDrawingTextFrameGeometry {
  /** Frame-to-text distances in CSS pixels. */
  readonly insets: Readonly<Record<"top" | "right" | "bottom" | "left", number>>;
  /** Clockwise rotation in the document plane. */
  readonly rotation: number;
  /** Inner text width in CSS pixels. */
  readonly width: number;
  /** Inner text height in CSS pixels. */
  readonly height: number;
  /** Preserve unwrapped text wider than a fixed frame around the original center. */
  readonly preserveInlineExtent?: boolean | undefined;
  /** Whether to fit the entire story affinely inside the frame. */
  readonly fitFrame?: boolean;
  /** Horizontal flip for fitted text. */
  readonly flipHorizontal?: boolean;
  /** Vertical flip for fitted text. */
  readonly flipVertical?: boolean;
  /** Vertical anchor inside the frame. */
  readonly verticalAlignment?: "top" | "center" | "bottom" | undefined;
  /** Vertical text flow; `width` and `height` are then the logical line length and block extent. */
  readonly writingMode?: QuireVerticalWritingMode | undefined;
  /** Preset warp bending the text, if any. */
  readonly warp?: QuireTextWarp | undefined;
}

/** Block flow measured in one drawing's local coordinates. */
export interface QuireDrawingTextLayoutBox extends QuireBlockFlowBox {
  /** Nested blocks and table cells that contribute visible content. */
  readonly children?: readonly QuireDrawingTextLayoutBox[];
  /** Visible table geometry, which may extend beyond the flow reservation. */
  readonly table?: { readonly rect: QuireRect };
}

/** Sizing behavior selected by the drawing owner before measurement. */
export type QuireDrawingTextSizing = "fixed-frame" | "fit-frame" | "height" | "width" | "width-and-height";

/** Parameters for measuring and accepting a drawing's inner text frame. */
export interface QuireDrawingTextLayoutOptions<Layout extends QuireDrawingTextLayoutBox> {
  /** Authored inner width in CSS pixels. */
  readonly width: number;
  /** Authored inner height in CSS pixels. */
  readonly height: number;
  /** Allow an automatically sized frame to shrink to the measured block height. */
  readonly allowHeightShrink?: boolean;
  /** Preserve unwrapped text wider than a fixed frame around the original center. */
  readonly preserveInlineExtent?: boolean | undefined;
  /** Inner width ceiling for width-and-height fitting, in CSS pixels. */
  readonly maxWidth?: number;
  /** How measured text and the authored frame constrain each other. */
  readonly sizing: QuireDrawingTextSizing;
  /** Measures the story for one inner width, preserving explicit breaks. */
  readonly measure: (width: number, unwrapped: boolean) => Layout;
}

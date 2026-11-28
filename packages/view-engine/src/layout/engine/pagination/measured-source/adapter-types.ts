import type { QuireLayoutBox } from "../../types";
import type { QuireTextFragment } from "@quirekit/layout/text";
import type { QuireMeasuredContainer, QuireMeasuredContainerItem } from "@quirekit/layout/pagination";
import type { QuireSpannedContainerItemStore } from "./container-items";

/** Reusable text-line prefix returned by the measured-source cache. */
export interface QuireMeasuredSourceTextPrefixReuse {
  /** Box-local measured items that can be retained from the previous text box. */
  readonly items: readonly QuireMeasuredContainerItem[];
  /** Current text fragments after the retained prefix that still need measuring. */
  readonly suffixFragments: readonly QuireTextFragment[];
}

/** Body measured item span owned by one top-level layout box. */
export interface QuireMeasuredSourceBodyBoxSpan {
  /** Inclusive measured body item index where the box starts. */
  readonly itemStart: number;
  /** Exclusive measured body item index where the box ends. */
  readonly itemEnd: number;
}

/** Reusable measured body prefix returned by the measured-source cache. */
export interface QuireMeasuredSourceBodyPrefixReuse {
  /** Body measured items retained from the previous container. */
  readonly items: readonly QuireMeasuredContainerItem[];
  /** Exclusive item index where the reusable prefix ends in `items`. */
  readonly itemEnd: number;
  /** Per-box item spans retained from the previous container. */
  readonly spans: readonly QuireMeasuredSourceBodyBoxSpan[];
  /** Number of current top-level boxes covered by the retained prefix. */
  readonly boxCount: number;
  /** Last flow bottom after the retained prefix items. */
  readonly previousBottom: number | null;
}

/** Reusable measured body suffix returned by the measured-source cache. */
export interface QuireMeasuredSourceBodySuffixReuse {
  /** Body measured items retained from the previous container and shifted forward. */
  readonly items: readonly QuireMeasuredContainerItem[];
  /** Per-box item spans within `items`, relative to the returned suffix item run. */
  readonly spans: readonly QuireMeasuredSourceBodyBoxSpan[];
  /** Number of current top-level boxes covered by the retained suffix. */
  readonly boxCount: number;
  /** Last flow bottom after the retained suffix items. */
  readonly previousBottom: number | null;
}

/** Request for appending a reusable measured body suffix directly into a target. */
export interface QuireMeasuredSourceBodySuffixAppendRequest {
  /** Current top-level layout boxes. */
  readonly boxes: readonly QuireLayoutBox[];
  /** First current top-level box to reuse. */
  readonly startBoxIndex: number;
  /** Flow bottom before the suffix is appended. */
  readonly previousBottom: number | null;
  /** Mutable measured item target receiving shifted suffix items. */
  readonly items: QuireMeasuredContainerItem[];
  /** Mutable body item spans receiving shifted suffix spans. */
  readonly spans: QuireMeasuredSourceBodyBoxSpan[];
  /** Index offset used when writing spans into the target. */
  readonly spanIndexOffset: number;
}

/** Result of appending a reusable measured body suffix. */
export interface QuireMeasuredSourceBodySuffixAppendResult {
  /** Number of current top-level boxes covered by the appended suffix. */
  readonly boxCount: number;
  /** Last flow bottom after the appended suffix items. */
  readonly previousBottom: number | null;
}

/** Cache adapter used while converting layout boxes into measured pagination items. */
export interface QuireMeasuredSourceCacheAdapter {
  /** Measured items of spanned containers kept for the next frame. */
  readonly containerItems?: QuireSpannedContainerItemStore | undefined;

  /**
   * Reads cached measured items for a layout box.
   *
   * @param box - Layout box used as the identity key.
   * @returns Cached measured items, or undefined on a miss.
   */
  get(box: QuireLayoutBox): readonly QuireMeasuredContainerItem[] | undefined;

  /**
   * Stores measured items for a layout box.
   *
   * @param box - Layout box used as the identity key.
   * @param items - Measured items produced from the box.
   * @returns Nothing.
   */
  set(box: QuireLayoutBox, items: readonly QuireMeasuredContainerItem[]): void;

  /**
   * Reads a reusable measured prefix for a locally edited text box.
   *
   * @param box - Current text layout box.
   * @returns Reusable prefix items and suffix fragments, or undefined on fallback.
   */
  getTextPrefix?(
    box: QuireLayoutBox
  ): QuireMeasuredSourceTextPrefixReuse | undefined;

  /**
   * Stores the latest measured items for a text box.
   *
   * @param box - Current text layout box.
   * @param items - Measured items produced from the box.
   * @returns Nothing.
   */
  setTextBox?(box: QuireLayoutBox, items: readonly QuireMeasuredContainerItem[]): void;

  /**
   * Reads a reusable measured body prefix before the current dirty range.
   *
   * @param boxes - Current top-level layout boxes.
   * @param dirtyRange - Current changed document range.
   * @returns Reusable body prefix, or undefined on fallback.
   */
  getBodyPrefix?(
    boxes: readonly QuireLayoutBox[],
    dirtyRange: QuireLayoutBox["range"]
  ): QuireMeasuredSourceBodyPrefixReuse | undefined;

  /**
   * Reads a reusable measured body suffix after the current dirty range.
   *
   * @param boxes - Current top-level layout boxes.
   * @param startBoxIndex - First current top-level box to reuse.
   * @param previousBottom - Flow bottom before the suffix is appended.
   * @returns Reusable body suffix, or undefined on fallback.
   */
  getBodySuffix?(
    boxes: readonly QuireLayoutBox[],
    startBoxIndex: number,
    previousBottom: number | null
  ): QuireMeasuredSourceBodySuffixReuse | undefined;

  /**
   * Appends a reusable measured body suffix after the current dirty range.
   *
   * @param request - Current boxes, suffix start, flow state, and mutable targets.
   * @returns Append result, or undefined on fallback.
   */
  appendBodySuffix?(
    request: QuireMeasuredSourceBodySuffixAppendRequest
  ): QuireMeasuredSourceBodySuffixAppendResult | undefined;

  /**
   * Stores the latest measured body container for future prefix reuse.
   *
   * @param boxes - Top-level layout boxes used to build the body container.
   * @param container - Measured body container produced for those boxes.
   * @param spans - Body item spans owned by each top-level layout box.
   * @returns Nothing.
   */
  setBodyContainer?(
    boxes: readonly QuireLayoutBox[],
    container: QuireMeasuredContainer,
    spans: readonly QuireMeasuredSourceBodyBoxSpan[]
  ): void;
}

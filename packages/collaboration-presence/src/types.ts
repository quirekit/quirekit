import type { QuireMountedEditorView } from "@quirekit/core";

/** Minimal public geometry surface; adapters may provide optional passive range queries. */
export interface PresenceView extends Pick<QuireMountedEditorView, "state" | "coordsAtPos" | "onGeometryUpdate"> {
  /** @param range - Half-open range in the current canonical document. @param sourceDocument - Exact immutable source; stale geometry must return null. @returns Actual visual line bands in client CSS pixels, without changing local selection. */
  getTextRangeRects?(range: { readonly from: number; readonly to: number }, sourceDocument: QuireMountedEditorView["state"]["doc"]): readonly PresenceTextRangeRect[] | null;
  /** @param range - Half-open range in the current canonical document. @param sourceDocument - Exact immutable source. @returns Boxes of structured targets in the range, such as table cells; empty when there are none, null for stale geometry. */
  getStructuredRangeRects?(range: { readonly from: number; readonly to: number }, sourceDocument: QuireMountedEditorView["state"]["doc"]): readonly PresenceTextRangeRect[] | null;
}

/** Structural passive range geometry, independent of a particular mounted implementation. */
export interface PresenceTextRangeRect {
  /** Left edge in client CSS pixels. */
  readonly x: number;
  /** Top edge in client CSS pixels. */
  readonly y: number;
  /** Actual visual line-segment width. */
  readonly width: number;
  /** Actual visual line-segment height. */
  readonly height: number;
}

/** One live editor instance, with anchors already resolved by its collaboration provider. */
export interface PresenceParticipant {
  /** Unique connection identity; multiple connections may belong to one user. */
  readonly id: string;
  /** Stable authenticated user identity. */
  readonly userId: string;
  /** Host-supplied display name. */
  readonly name: string;
  /** Host-supplied six-digit hex color. */
  readonly color: string;
  /** Activity is owned by the provider's input/lease policy, never inferred from remote transactions. */
  readonly activity: "editing" | "viewing";
  /** Local-document PM coordinates, or null when absent, stale or deleted. */
  readonly selection: { readonly anchor: number; readonly head: number } | null;
  /** Highlighted ranges of a selection that is not one text range, such as table cells; they replace anchor to head for the highlight. */
  readonly ranges?: readonly { readonly from: number; readonly to: number }[] | undefined;
}

/** Projection of remote peers onto one exact immutable document. */
export interface PresenceSnapshot {
  /** The document identity against which all participant coordinates were resolved. */
  readonly document: QuireMountedEditorView["state"]["doc"];
  /** Remote participants only; the caller excludes the current connection. */
  readonly participants: readonly PresenceParticipant[];
}

/** Mounted geometry and clipping authorities; no transport or collaboration algorithm. */
export interface PresenceLayerOptions {
  /** Existing Canvas, SVG or DOM view with public client-space caret geometry. */
  readonly view: PresenceView;
  /** Visible document viewport used for clipping, independent of page placement. */
  readonly viewport: HTMLElement;
  /**
   * Element that holds the layer, the viewport's parent by default. Name one when the product stacks its own panels
   * inside that parent; carets stay clipped to the viewport either way.
   */
  readonly container?: HTMLElement | undefined;
  /** Optional product-localized label. @param participant - Authenticated peer. @returns Label; default is the display name. */
  readonly label?: (participant: PresenceParticipant) => string;
}

/** Explicit provider-to-presentation lifecycle. */
export interface PresenceLayer {
  /** Replaces the latest provider projection. @param snapshot - Anchors bound to the exact current document; one RAF consumes all invalidations. */
  update(snapshot: PresenceSnapshot): void;
  /** Removes the layer and every callback; safe to call twice. */
  destroy(): void;
}

/** One resolved caret in client CSS pixels. */
export interface PresenceCaret {
  /** Participant and semantic label. */
  readonly participant: PresenceParticipant;
  /** Left edge in client CSS pixels. */
  readonly left: number;
  /** Top edge in client CSS pixels. */
  readonly top: number;
  /** Caret height in CSS pixels. */
  readonly height: number;
}

/** Separate visual line bands of one remote text range; never a local selection. */
export interface PresenceSelection {
  /** Authenticated participant owning this passive highlight. */
  readonly participant: PresenceParticipant;
  /** Actual client-space line segments from the mounted geometry authority. */
  readonly rects: readonly PresenceTextRangeRect[];
}

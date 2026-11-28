import type { OFDDestination } from "../../document/types";

/** A standard destination resolved within the owning source document, in page millimetres. */
export interface OFDSourceDestination {
  /** Standard viewport interpretation. */
  readonly type: NonNullable<OFDDestination["type"]>;
  /** Native target page ID. */
  readonly pageId: string;
  /** Resolved target page entry. */
  readonly pagePath: string;
  /** Target left coordinate, defaulting to zero. */
  readonly left: number;
  /** Target top coordinate, defaulting to zero. */
  readonly top: number;
  /** Target right coordinate, required for FitR. */
  readonly right?: number;
  /** Target bottom coordinate, required for FitR. */
  readonly bottom?: number;
  /** Requested scale; zero or absent preserves current scale. */
  readonly zoom?: number;
}

/** One native outline node; reading it neither executes actions nor adopts an editing model. */
export interface OFDSourceOutline {
  /** Decoded title from the source. */
  readonly title: string;
  /** Initial expansion state; defaults to true. */
  readonly expanded: boolean;
  /** Actual children in file order, independent of the optional Count hint. */
  readonly children: readonly OFDSourceOutline[];
  /** First supported click jump, resolved without selecting a drawing object. */
  readonly destination?: OFDSourceDestination;
  /** Why no local destination is available; the title and children remain usable. */
  readonly unavailable?: "no-target" | "unsupported-action" | "invalid-target";
}

/** One outline entry to write: a title, an optional XYZ jump within the document and nested entries. */
export interface OFDSourceOutlineEntry {
  /** Visible title, without control characters. */
  readonly title: string;
  /** Point the entry jumps to; absent writes an entry without an action. */
  readonly destination?: {
    /** Target page ID within the document. */
    readonly pageId: string;
    /** Page-space left coordinate in millimetres. */
    readonly left: number;
    /** Page-space top coordinate in millimetres. */
    readonly top: number;
  };
  /** Nested entries in order. */
  readonly children?: readonly OFDSourceOutlineEntry[];
}

/** Replaces a Document's outline tree; an empty list removes it. */
export interface OFDSetOutlinesChange {
  /** Native structure operation. */
  readonly type: "set-outlines";
  /** Owning Document entry. */
  readonly documentPath: string;
  /** Complete outline tree in order. */
  readonly outlines: readonly OFDSourceOutlineEntry[];
}

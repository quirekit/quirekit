/** Viewport geometry needed to place one anchor in a comment rail. */
export interface QuireKitCommentAnchorProjection {
  /** Anchor top in browser viewport coordinates. */
  readonly anchorClientY: number;
  /** Comment-list origin in browser viewport coordinates. */
  readonly railClientY: number;
}

/** Measured geometry of one comment card, in document order. */
export interface QuireKitCommentCardGeometry {
  /** Anchor top relative to the comment-list origin. */
  readonly anchorTop: number;
  /** Measured card height in CSS pixels. */
  readonly cardHeight: number;
}

/** Collision-free layout of one document-height comment rail. */
export interface QuireKitCommentRailLayout {
  /** Card tops relative to the comment-list origin, in input order. */
  readonly cardTops: readonly number[];
  /** Bottom of the collision-expanded card stack. */
  readonly stackBottom: number;
  /** Rail height, at least the document height. */
  readonly railHeight: number;
  /** Whether the cards extend past the document height. */
  readonly hasDocumentOverflow: boolean;
}

/** One card that belongs beside a page, in order of its text. */
export interface QuireKitCommentPageCard {
  /** Top of the text the card belongs to, in rail pixels. */
  readonly anchorTop: number;
  /** Height of the complete card. */
  readonly cardHeight: number;
  /** Whether the card stays complete on a crowded page, as the selected card and unsent text do. */
  readonly expanded: boolean;
}

/** Cards and room of one page. */
export interface QuireKitCommentPageInput {
  /** Cards in order of their text. */
  readonly cards: readonly QuireKitCommentPageCard[];
  /** Top of the page, in rail pixels. */
  readonly pageTop: number;
  /** Bottom of the page, in rail pixels. */
  readonly pageBottom: number;
  /** Card the others make room for, and the top it should have. */
  readonly selected?: {
    /** Index into `cards`. */
    readonly index: number;
    /** Wanted top in rail pixels, usually that of its text. */
    readonly top: number;
    /** Whether it was chosen at that top, which it then leaves only while every card stays complete. */
    readonly held?: boolean | undefined;
    /** Farthest it may move from its wanted top, where that is less than usual. */
    readonly limit?: number | undefined;
  } | undefined;
}

/** How one card appears beside its page. */
export type QuireKitCommentPlacement =
  | { readonly kind: "card" | "row"; readonly top: number }
  | { readonly kind: "hidden" };

/** Stands for cards a page has no room for. */
export interface QuireKitCommentOverflowMark {
  /** Top in rail pixels. */
  readonly top: number;
  /** Number of cards it stands for. */
  readonly count: number;
  /** Index of the one closest to the cards that show. */
  readonly nearest: number;
}

/** Arrangement of one page. */
export interface QuireKitCommentPageLayout {
  /** Whether some cards are reduced to rows. */
  readonly crowded: boolean;
  /** Placement of every card, in input order. */
  readonly placements: readonly QuireKitCommentPlacement[];
  /** At most one mark above and one below the selected card. */
  readonly marks: readonly QuireKitCommentOverflowMark[];
}

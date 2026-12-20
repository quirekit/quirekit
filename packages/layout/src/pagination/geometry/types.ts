import type { QuireAffineTransform, QuireRect } from "@quirekit/renderer";
import type { QuireWritingModeFrame } from "../../writing-mode/types";
import type { QuireBorderBoxEdge, QuireBorderBoxStroke } from "../../block-flow/border-box";

/** Optional body rectangles selected by physical page position. */
export interface QuirePageBodyRectVariants {
  /** Body rectangle used by the first physical page. */
  readonly first?: QuireRect | undefined;
  /** Body rectangle used by odd physical pages after the first page. */
  readonly odd?: QuireRect | undefined;
  /** Body rectangle used by even physical pages. */
  readonly even?: QuireRect | undefined;
}

/** One column slot expressed relative to the page body rectangle. */
export interface QuirePageColumn {
  /** Horizontal offset from the body rectangle's left edge, in CSS pixels. */
  readonly offset: number;
  /** Column width in CSS pixels. */
  readonly width: number;
}

/** Multi-column body layout shared by every page of one geometry template. */
export interface QuirePageColumnTemplate {
  /** Ordered column slots; templates always describe at least two columns. */
  readonly columns: readonly QuirePageColumn[];
  /** Whether a separator line is drawn before every non-empty column after the first. */
  readonly separator: boolean;
  /** Width at which body content is measured: the widest column; narrower columns narrow their lines through page feedback. */
  readonly measureWidth: number;
}

/** Geometry template used when deriving page fragments. */
export interface QuirePageGeometry {
  /** Full page rectangle for the first page in document layout coordinates. */
  readonly pageRect: QuireRect;
  /** Body rectangle available for flow content on the first page. */
  readonly bodyRect: QuireRect;
  /** Optional page-position body rectangles expressed in first-page coordinates. */
  readonly bodyRectVariants?: QuirePageBodyRectVariants | undefined;
  /** Original section margins before header or footer occupancy changed the body variants. */
  readonly marginRectVariants?: QuirePageBodyRectVariants | undefined;
  /** Vertical gap inserted between resolved page rectangles. */
  readonly pageGap?: number;
  /** Optional multi-column body layout; absent means one column equal to the body. */
  readonly columns?: QuirePageColumnTemplate | undefined;
  /**
   * Document-space top of the first page's body when the flow starts below other
   * content already placed on that page. Only narrows page zero's body and columns.
   */
  readonly firstPageBodyTop?: number | undefined;
  /** Space after the content preceding the flow elsewhere, which the flow's leading space before collapses with. */
  readonly precedingSpacingAfter?: number | undefined;
  /**
   * Document-space bottom of the first page's body when the page bottom already
   * holds notes of an earlier section sharing the page. Only narrows page zero.
   */
  readonly firstPageBodyBottom?: number | undefined;
  /** Whether the columns of the last page are balanced to equal heights. */
  readonly balanceLastPageColumns?: boolean | undefined;
  /** Borders drawn around the pages. */
  readonly borders?: QuirePageBorders | undefined;
  /** Vertical placement of body content on pages it does not fill; absent places it at the top. */
  readonly verticalAlignment?: QuirePageVerticalAlignment | undefined;
  /** Whether the next flow continues on the last page, which then keeps its content at the top. */
  readonly lastPageShared?: boolean | undefined;
  /** Whether a single-column page's notes follow its last body line instead of sitting at the page bottom. */
  readonly notesBeneathText?: boolean | undefined;
  /**
   * Vertical body text: body, column and variant rectangles are then logical, sharing the
   * physical body's top-left with width and height swapped, and each page turns a quarter.
   */
  readonly writingMode?: "vertical-rl" | undefined;
}

/**
 * Vertical placement of body content: centered, against the bottom, or with the free space
 * divided evenly between top-level blocks.
 */
export type QuirePageVerticalAlignment = "center" | "bottom" | "justify";

/** Borders a section draws around its pages, in CSS pixels. */
export interface QuirePageBorders {
  /** Edge the border distances are measured from: the sheet edge, or the page margins. */
  readonly offsetFrom: "page" | "text";
  /** Whether the borders paint over or under the text. */
  readonly zOrder: "front" | "back";
  /** Pages of the section showing the borders. */
  readonly display: "allPages" | "firstPage" | "notFirstPage";
  /** Top border. */
  readonly top?: QuireBorderBoxEdge | undefined;
  /** Right border. */
  readonly right?: QuireBorderBoxEdge | undefined;
  /** Bottom border. */
  readonly bottom?: QuireBorderBoxEdge | undefined;
  /** Left border. */
  readonly left?: QuireBorderBoxEdge | undefined;
}

/** Page borders resolved for one page. */
export interface QuirePagePaintedBorders {
  /** Whether the strokes paint over or under the text. */
  readonly zOrder: "front" | "back";
  /** Strokes in document layout coordinates. */
  readonly strokes: readonly QuireBorderBoxStroke[];
}

/** Page and body rectangles resolved for one concrete page index. */
export interface QuireResolvedPageGeometry {
  /** Full page rectangle for a concrete page in document layout coordinates. */
  readonly pageRect: QuireRect;
  /** Body rectangle for a concrete page in document layout coordinates. */
  readonly bodyRect: QuireRect;
  /** Physical margin rectangle when band occupancy narrows the flow rectangle. */
  readonly marginRect?: QuireRect | undefined;
  /** Column rectangles in document layout coordinates, present only for multi-column pages. */
  readonly columnRects?: readonly QuireRect[] | undefined;
  /** Page borders shown on this page. */
  readonly borders?: QuirePagePaintedBorders | undefined;
  /** Whether single-column notes follow the last body line. */
  readonly notesBeneathText?: boolean | undefined;
  /** Vertical body text; the body rectangle is then logical. */
  readonly writingMode?: "vertical-rl" | undefined;
}


/** Values determining page geometry, policy, and collected source-context coverage. */
export interface QuirePaginationGeometryKeyOptions {
  /** Page geometry template resolved by the page driver. */
  readonly pageGeometry: QuirePageGeometry;
  /** Widow policy value. */
  readonly widows?: number | undefined;
  /** Orphan policy value. */
  readonly orphans?: number | undefined;
  /** Whether retained pages include query provenance. Defaults to true. */
  readonly collectSourceFragments?: boolean | undefined;
  /** Normalized projection clips controlling source-context collection. */
  readonly projectionClipRects?: readonly QuireRect[] | undefined;
}

/** Page facts needed to turn its vertical body content. */
export interface QuirePageTurnPage {
  /** Zero-based page index. */
  readonly pageIndex: number;
  /** Physical page rectangle. */
  readonly pageRect: QuireRect;
  /** Logical body rectangle when the page has vertical text. */
  readonly bodyRect: QuireRect;
  /** Vertical body text, or undefined for a horizontal page. */
  readonly writingMode?: "vertical-rl" | undefined;
  /** Content on a vertical page that keeps its physical orientation. */
  readonly upright?: readonly QuirePageTurnUpright[] | undefined;
  /** Document ranges of the header and footer stories, which stay physical on a vertical page. */
  readonly bands?: readonly { readonly from: number; readonly to: number }[] | undefined;
  /** Stories on the page laid out horizontally and painted a quarter turn, such as vertical text boxes. */
  readonly stories?: readonly QuirePageTurnStory[] | undefined;
}

/** Story laid out horizontally in its own frame and painted a quarter turn. */
export interface QuirePageTurnStory {
  /** Layout rectangle of the story. */
  readonly rect: QuireRect;
  /** Document range of the story. */
  readonly range: { readonly from: number; readonly to: number };
  /** Maps story points onto the page. */
  readonly toPhysical: QuireAffineTransform;
  /** Maps page points into the story. */
  readonly toLogical: QuireAffineTransform;
  /** Turned rectangle of the story on the page. */
  readonly bounds: QuireRect;
  /** Whether the selection lies in the story, so that points on it reach its text. */
  readonly active?: boolean | undefined;
}

/** Content laid out in a vertical page's logical body that stays upright on the physical page. */
export interface QuirePageTurnUpright {
  /** Visual rectangle in logical coordinates, kept clear of the body's lines. */
  readonly rect: QuireRect;
  /** Turned box the content occupies in the logical body; its turned center is the content's center on the page. */
  readonly box: QuireRect;
  /** Document range of the content. */
  readonly range: { readonly from: number; readonly to: number };
}

/** Layout node that may stay upright on a vertical page. */
export interface QuirePageTurnUprightCandidate {
  /** Layout rectangle; a zero-height flow anchor for an upright table. */
  readonly rect: QuireRect;
  /** Document range of the node. */
  readonly range: { readonly from: number; readonly to: number };
  /** Table product, when the node is a table. */
  readonly table?: { readonly rect: QuireRect; readonly floating?: { readonly upright?: boolean | undefined } | null | undefined } | undefined;
  /** Story occurrence owning the node. */
  readonly layoutOwner?: { readonly region: { readonly kind: string } } | undefined;
  /** Paint transform of a story painted turned. */
  readonly paintTransform?: QuireAffineTransform | undefined;
  /** Child nodes. */
  readonly children?: readonly QuirePageTurnUprightCandidate[] | undefined;
}

/** Body content of one vertical page, ready to paint inside its quarter turn. */
export interface QuirePageTurnGroup<Node> {
  /** Page owning the content. */
  readonly pageIndex: number;
  /** Physical page rectangle, the outer clip. */
  readonly pageRect: QuireRect;
  /** The page rectangle in logical coordinates, the inner clip. */
  readonly logicalPageRect: QuireRect;
  /** Quarter turn of the page body. */
  readonly frame: QuireWritingModeFrame;
  /** Content nodes in logical coordinates, upright clusters split out. */
  readonly nodes: readonly Node[];
  /** Story clip turning the nodes onto the physical page, upright clusters stood back up. */
  readonly clip: {
    /** Stable clip id. */
    readonly id: string;
    /** Inner clip in logical coordinates. */
    readonly rect: QuireRect;
    /** Quarter turn onto the physical page. */
    readonly transform: QuireAffineTransform;
    /** Physical bounds after the turn. */
    readonly visualBounds: QuireRect;
    /** Untransformed outer page clip. */
    readonly pageRect: QuireRect;
    /** Glyph paint standing upright clusters back up; absent for content that stays upright as a whole. */
    readonly glyphs?: { readonly kind: "upright" } | undefined;
  };
}

/** Object carrying one page rectangle in document space. */
export interface QuirePageRectHolder {
  /** Page rectangle in document space. */
  readonly pageRect: QuireRect;
}

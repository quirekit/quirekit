import type { OFDBox, OFDTextCode } from "../../model/types";
import type {
  OFDCopyObjectsChange,
  OFDInsertPageChange,
  OFDMoveObjectsChange,
  OFDRemoveObjectsChange,
  OFDRemovePageChange,
  OFDRestackObjectsChange,
  OFDSetPageAreaChange
} from "../page/types";
import type { OFDAddObjectTagsChange } from "./custom-data/types";
import type { OFDStrokePath } from "./strokes/types";

/** Native text appearance overrides, independent of editor semantics. */
export interface OFDTextPaintOverride {
  /** Exact native weight in steps of 100; cannot be combined with bold. */
  readonly weight?: number;
  /** Explicit text weight; false restores normal weight. */
  readonly bold?: boolean;
  /** Explicit italic posture. */
  readonly italic?: boolean;
  /** Opaque six-digit sRGB fill. */
  readonly color?: string;
}

/** Native filled rectangle participating in an atomic text replacement. */
export interface OFDTextPaintRectangle {
  /** Unique positive drawing identity. */
  readonly id: string;
  /** Page-space rectangle in millimetres. */
  readonly boundary: OFDBox;
  /** Opaque six-digit sRGB fill. */
  readonly color: string;
  /** Draw before or after the text group. */
  readonly layer: "background" | "foreground";
}

/** Replaces owned filled paths before an unchanged anchor in one native drawing context. */
export interface OFDReplaceRectanglesChange {
  /** Native structure operation. */
  readonly type: "replace-rectangles";
  /** Existing drawing which remains immediately after the replacement paths. */
  readonly anchorKey: string;
  /** Owned editable paths removed or reused; never includes the anchor. */
  readonly keys: readonly string[];
  /** Complete opaque rectangles in paint order. */
  readonly rectangles: readonly Omit<OFDTextPaintRectangle, "layer">[];
}

/** Click action attached to a generated text object. */
export type OFDTextObjectAction =
  | {
      /** Opens an external or relative address. */
      readonly type: "uri";
      /** Target address. */
      readonly uri: string;
    }
  | {
      /** Jumps to a named document bookmark. */
      readonly type: "goto-bookmark";
      /** Bookmark name. */
      readonly bookmark: string;
    }
  | {
      /** Jumps to a point of a page, an XYZ destination. */
      readonly type: "goto-page";
      /** Native page ID. */
      readonly pageId: string;
      /** Page-space left coordinate in millimetres. */
      readonly left: number;
      /** Page-space top coordinate in millimetres. */
      readonly top: number;
    };

/** Named bookmark destination at a page-space point. */
export interface OFDBookmarkDestination {
  /** Document-unique name. */
  readonly name: string;
  /** Target page ID within the document. */
  readonly pageId: string;
  /** Page-space left coordinate in millimetres. */
  readonly left: number;
  /** Page-space top coordinate in millimetres. */
  readonly top: number;
}

/** Inserts, moves or removes named document bookmarks while retaining all others. */
export interface OFDUpdateBookmarksChange {
  /** Native structure operation. */
  readonly type: "update-bookmarks";
  /** Owning Document entry. */
  readonly documentPath: string;
  /** Bookmarks written with an XYZ destination, replacing any of the same name. */
  readonly upsert: readonly OFDBookmarkDestination[];
  /** Names removed when present. */
  readonly remove: readonly string[];
  /**
   * Destinations of anchors kept out of the list, such as an editor's generated targets: jumps to them among `links`
   * are written as explicit jumps to these destinations, and a bookmark of the same name in the list is removed.
   */
  readonly targets?: readonly OFDBookmarkDestination[];
  /**
   * Text drawings that may jump to these or other bookmarks of the Document. Each click jump that names the bookmark,
   * or points at its destination before this change, is written as an explicit jump to its destination after it.
   */
  readonly links?: readonly OFDBookmarkLink[];
}

/** A text drawing whose click jump follows a named bookmark. */
export interface OFDBookmarkLink {
  /** Text drawing identity. */
  readonly key: string;
  /** Bookmark the drawing links to. */
  readonly bookmark: string;
}

/** One native text object generated from a safe source drawing template. */
export interface OFDTextObjectReplacement {
  /** Click actions; absent or empty removes any copied from the template. */
  readonly actions?: readonly OFDTextObjectAction[];
  /** Explicit appearance fields; absent fields retain source template values. */
  readonly style?: OFDTextPaintOverride;
  /** Reused source ID or a new positive OFD numeric ID above the document maximum. */
  readonly id: string;
  /** Existing text object supplying font, colour and drawing attributes. */
  readonly templateKey: string;
  /** Complete page-space clipping rectangle in millimetres. */
  readonly boundary: OFDBox;
  /** Positive font size in millimetres. */
  readonly size: number;
  /** Complete positioned lines, including explicit empty lines. */
  readonly codes: readonly OFDTextCode[];
  /** Complete one-to-one glyph mapping for all positioned lines. */
  readonly glyphs?: readonly number[];
  /** Explicit native font resource ID, defaulting to the source template. */
  readonly fontId?: string;
  /** Optional standard reading direction for one positioned run. */
  readonly readDirection?: 0 | 90 | 180 | 270;
  /** Leaves out the template's clip, as for body text, which is drawn unclipped. */
  readonly unclipped?: boolean;
}

/** Atomic replacement or insertion of a group of native text objects. */
export interface OFDReplaceTextObjectsChange {
  /** Owned auxiliary paths or generated marker text removed in the same drawing context. */
  readonly decorationKeys?: readonly string[];
  /** Filled native rectangles compiled alongside the text. */
  readonly decorations?: readonly OFDTextPaintRectangle[];
  /** Stroked native paths painted after the text, such as patterned underlines; owned keys share decorationKeys. */
  readonly strokes?: readonly OFDTextStrokePath[];
  /** Native structure operation. */
  readonly type: "replace-text-objects";
  /** Existing insertion anchor in the target page and layer. */
  readonly anchorKey: string;
  /** Replaced objects in that same parent, or an empty array for insertion. */
  readonly keys: readonly string[];
  /** Replacement objects in drawing order; empty removes a nonempty validated source group. */
  readonly objects: readonly OFDTextObjectReplacement[];
}

/** Namespace-owned text payload linked through standard OFD CustomTags. */
export interface OFDSetCustomDataChange {
  /** Business-data operation. */
  readonly type: "set-custom-data";
  /** Owning Document entry. */
  readonly documentPath: string;
  /** Unique business namespace within this document. */
  readonly namespace: string;
  /** Complete opaque payload stored as XML character data. */
  readonly value: string;
  /** Optional XSD bytes for SchemaLoc. Omit to retain the current reference or set null to clear it. */
  readonly schema?: Uint8Array | null;
}

/**
 * Removes the business payloads whose namespace starts with a prefix, with their CustomTags entries; payloads of other
 * namespaces stay byte for byte. The CustomTags list and its Document reference go when nothing is left in it.
 */
export interface OFDRemoveCustomDataChange {
  /** Business-data operation. */
  readonly type: "remove-custom-data";
  /** Owning Document entry. */
  readonly documentPath: string;
  /** Namespace prefix owned by the caller, such as `https://example.com/app/`. */
  readonly prefix: string;
}

/**
 * Image insertion: either with its own page resource holding the given bytes, or drawing an existing image resource of
 * the document's `DocumentRes`, so that many pages can show one stored picture.
 */
export type OFDInsertImageChange = OFDInsertOwnImageChange | OFDInsertSharedImageChange;

/** Fields shared by both image insertion forms. */
export interface OFDInsertImageBase {
  /** Native structure operation. */
  readonly type: "insert-image";
  /** New numeric object ID; with bytes, the next ID is their resource. */
  readonly id: string;
  /** Complete page-space image bounds in millimetres. */
  readonly boundary: OFDBox;
  /** Image unit-square transform relative to the boundary origin; absent fills the boundary. */
  readonly ctm?: import("../../model/types").OFDMatrix;
  /** Standard click actions of the new picture. */
  readonly actions?: readonly OFDTextObjectAction[];
}

/** Assigns standard click actions to one drawing, retaining its other event actions. */
export interface OFDSetObjectActionsChange {
  /** Native operation. */
  readonly type: "set-object-actions";
  /** Existing drawing identity. */
  readonly key: string;
  /** Replacement click actions; an empty array removes click actions. */
  readonly actions: readonly OFDTextObjectAction[];
}

/** Image stored with its own page resource, painted after an anchor. */
export interface OFDInsertOwnImageChange extends OFDInsertImageBase {
  /** Existing object supplying the target page and drawing parent. */
  readonly anchorKey: string;
  /** Complete PNG or JPEG bytes, copied during preparation. */
  readonly data: Uint8Array;
  /** Absent: the bytes get their own page resource. */
  readonly resourceId?: undefined;
  /** Absent: the anchor gives the page. */
  readonly pagePath?: undefined;
}

/**
 * Image drawing an existing document resource, painted after an anchor or, given a page instead, beneath or above
 * everything else on it. Exactly one of `anchorKey` and `pagePath` is given.
 */
export interface OFDInsertSharedImageChange extends OFDInsertImageBase {
  /** Existing object supplying the target page and drawing parent. */
  readonly anchorKey?: string;
  /** Page receiving the image first in its first content layer or last in its last one; a layer is created when it has none. */
  readonly pagePath?: string;
  /** With `pagePath`: `back` paints the image beneath everything else on the page; default `front`. */
  readonly placement?: "front" | "back";
  /** Absent: the image stores no bytes. */
  readonly data?: undefined;
  /** ID of an image `MultiMedia` in the document's own resource dictionaries. */
  readonly resourceId: string;
}

/** Same-format asset replacement for an isolated native image. */
export interface OFDReplaceImageChange {
  /** Native asset operation. */
  readonly type: "replace-image";
  /** Existing image backed by an isolated, same-format asset. */
  readonly key: string;
  /** Complete PNG or JPEG bytes. */
  readonly data: Uint8Array;
}

/** Fixed native grid underlying a basic authoring table. */
export interface OFDInsertGridChange {
  /** Native structure operation. */
  readonly type: "insert-grid";
  /** Existing object supplying page and drawing-parent ownership. */
  readonly anchorKey: string;
  /** Draws the grid immediately after the anchor (default) or immediately before it. */
  readonly placement?: "after" | "before";
  /** New positive numeric object ID. */
  readonly id: string;
  /** Complete page-space grid bounds in millimetres. */
  readonly boundary: OFDBox;
  /** Positive row count, bounded to one hundred. */
  readonly rows: number;
  /** Positive column count, bounded to twenty. */
  readonly columns: number;
}

/** Replaces the geometry of an existing simple native grid, retaining its paint. */
export interface OFDSetGridChange {
  /** Explicit stroke visibility; omitted preserves original paint. */
  readonly stroke?: boolean;
  /** Optional complete physical partition; merged interiors have no grid line. */
  readonly cells?: readonly import("../../geometry/grid/types").OFDGridCellBounds[];
  /** Native structure operation. */
  readonly type: "set-grid";
  /** Existing path identity. */
  readonly key: string;
  /** Complete page-space geometry in millimetres. */
  readonly boundary: OFDBox;
  /** Positive row heights whose sum equals the boundary height. */
  readonly rowHeights: readonly number[];
  /** Positive column widths whose sum equals the boundary width. */
  readonly columnWidths: readonly number[];
}

/** Document-scoped font resource embedded together with its first text usage. */
export interface OFDEmbedFontChange {
  /** Native resource operation. */
  readonly type: "embed-font";
  /** Existing owning document. */
  readonly documentPath: string;
  /** New globally unused positive numeric resource ID. */
  readonly id: string;
  /** Declared font family. */
  readonly name: string;
  /** Complete embeddable font bytes, copied during preparation. */
  readonly data: Uint8Array;
}

/** Format-owned structure operations, validated before publishing a source version. */
export type OFDStructureChange =
  | OFDSetObjectActionsChange
  | import("./strokes/types").OFDReplaceStrokesChange
  | import("./paths/types").OFDReplacePathsChange
  | OFDReplaceRectanglesChange
  | OFDReplaceTextObjectsChange
  | OFDAddObjectTagsChange
  | OFDSetCustomDataChange
  | OFDRemoveCustomDataChange
  | OFDInsertImageChange
  | OFDReplaceImageChange
  | OFDInsertGridChange
  | OFDSetGridChange
  | OFDEmbedFontChange
  | OFDSetPageAreaChange
  | OFDUpdateBookmarksChange
  | import("../navigation/types").OFDSetOutlinesChange
  | import("./annotations/types").OFDSetOwnedAnnotationsChange
  | import("./annotations/types").OFDEditAnnotationsChange
  | import("./takeover/types").OFDIdentifyObjectsChange
  | import("./takeover/types").OFDInsertBlankTextChange
  | import("./font-file-types").OFDReplaceFontFileChange
  | import("../document-info/types").OFDSetDocumentInfoChange
  | import("../page-template/types").OFDSetPageTemplateChange
  | import("../media/types").OFDSetDocumentMediaChange
  | import("../permissions/types").OFDRestrictEditingChange
  | OFDInsertPageChange
  | OFDRemovePageChange
  | OFDMoveObjectsChange
  | OFDRemoveObjectsChange
  | OFDCopyObjectsChange
  | OFDRestackObjectsChange;

/** Stroked text decoration: line or cubic Bézier subpaths, each starting with a move. */
export type OFDTextStrokePath = OFDStrokePath;

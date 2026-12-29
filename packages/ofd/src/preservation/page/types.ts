import type { OFDBox } from "../../model/types";

/** Effective standard page rectangles after page overrides, declared templates and document inheritance. */
export interface OFDPageArea {
  /** Physical paper rectangle in millimetres. */
  readonly physicalBox: OFDBox;
  /** Explicit content rectangle when declared by the effective page area. */
  readonly contentBox?: OFDBox;
}

/** Native page geometry assignment preserving unrelated page content. */
export interface OFDSetPageAreaChange {
  /** Standard page-area operation. */
  readonly type: "set-page-area";
  /** Existing physical page entry. */
  readonly pagePath: string;
  /** Complete physical paper rectangle. */
  readonly physicalBox: OFDBox;
  /** Complete positive body rectangle within the paper. */
  readonly contentBox: OFDBox;
}

/** Inserts an empty native page that inherits the effective page area of its source page. */
export interface OFDInsertPageChange {
  /** Standard page-list operation. */
  readonly type: "insert-page";
  /** Existing page after which the new page is listed; supplies template and area inheritance. */
  readonly afterPagePath: string;
  /** New page ID above the document maximum, followed by its body layer ID. */
  readonly id: string;
}

/** Removes a page that contains no drawing content and is not referenced by navigation or annotations. */
export interface OFDRemovePageChange {
  /** Standard page-list operation. */
  readonly type: "remove-page";
  /** Existing physical page entry. */
  readonly pagePath: string;
}

/** Moves native drawings to another page of the same document, retaining IDs, resources and order. */
export interface OFDMoveObjectsChange {
  /** Standard drawing-ownership operation. */
  readonly type: "move-objects";
  /** Existing objects, in the drawing order they take on the target page. */
  readonly keys: readonly string[];
  /** Existing target page entry, different from every source page. */
  readonly targetPagePath: string;
  /** Existing target-page object after which the group is inserted; omitted appends to the body layer. */
  readonly afterKey?: string;
}

/** Copies native drawings under new IDs. Images and composites must retain their original parent. */
export interface OFDCopyObjectsChange {
  /** Standard drawing-ownership operation. */
  readonly type: "copy-objects";
  /** Existing objects, in the drawing order their copies take. */
  readonly keys: readonly string[];
  /** New numeric object IDs, one per copied object, not lower than the document's next ID. */
  readonly ids: readonly string[];
  /** Existing target page entry; it may be the page of the originals. */
  readonly targetPagePath: string;
  /** Optional preceding drawing. Defaults to the original parent for resource instances, otherwise the body layer. */
  readonly afterKey?: string;
}

/** Paints drawings of one parent beneath or above its other drawings, keeping their own order, IDs and resources. */
export interface OFDRestackObjectsChange {
  /** Standard drawing-order operation. */
  readonly type: "restack-objects";
  /** Existing editable drawings sharing one parent, in the order they take. */
  readonly keys: readonly string[];
  /** `back` paints them first in their parent, beneath its other drawings; `front` last, above them. */
  readonly placement: "back" | "front";
}

/** Removes editable native drawings; resources they referenced stay because other drawings may share them. */
export interface OFDRemoveObjectsChange {
  /** Standard drawing-ownership operation. */
  readonly type: "remove-objects";
  /** Existing editable drawings. */
  readonly keys: readonly string[];
}

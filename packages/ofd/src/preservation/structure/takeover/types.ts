import type { OFDBox } from "../../../model/types";

/** Gives the page drawings of a Document that lack an `ID` new ones, so the editor can address them. */
export interface OFDIdentifyObjectsChange {
  /** Native structure operation. */
  readonly type: "identify-objects";
  /** Document entry. */
  readonly documentPath: string;
}

/** Puts one empty text object on a page, as the start of text on a page that has none. */
export interface OFDInsertBlankTextChange {
  /** Native structure operation. */
  readonly type: "insert-blank-text";
  /** Page entry. */
  readonly pagePath: string;
  /** Object box in page millimetres. */
  readonly boundary: OFDBox;
  /** Font resource ID of the Document. */
  readonly fontId: string;
  /** Font size in millimetres. */
  readonly size: number;
  /** Fill colour as RGB bytes; black by default. */
  readonly color?: readonly [number, number, number];
}

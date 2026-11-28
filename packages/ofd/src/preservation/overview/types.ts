import type { OFDBox } from "../../model/types";

/** One layer of a page: its type and how many drawings it holds. */
export interface OFDOverviewLayer {
  /** Layer ID, as written. */
  readonly id?: string;
  /** Body, Background or Foreground. */
  readonly type: string;
  /** Drawings in the layer, page blocks counted through. */
  readonly drawings: number;
}

/** One page of a Document. */
export interface OFDOverviewPage {
  /** Page ID. */
  readonly id: string;
  /** Page entry. */
  readonly path: string;
  /** Paper box in millimetres. */
  readonly physicalBox?: OFDBox;
  /** Layers of its content, in drawing order. */
  readonly layers: readonly OFDOverviewLayer[];
}

/** One font a Document declares. */
export interface OFDOverviewFont {
  /** Font resource ID. */
  readonly id: string;
  /** Declared name. */
  readonly name: string;
  /** Whether the package carries its file. */
  readonly embedded: boolean;
  /** Size of the embedded file in bytes. */
  readonly bytes?: number;
}

/** Facts about one Document of a package, as a document information panel shows them. */
export interface OFDDocumentOverview {
  /** Document entry. */
  readonly documentPath: string;
  /** `DocInfo/DocID` of its `DocBody`, when written. */
  readonly docId?: string;
  /** Pages in order. */
  readonly pages: readonly OFDOverviewPage[];
  /** Declared fonts. */
  readonly fonts: readonly OFDOverviewFont[];
}

/** One appearance position, field for field the `StampAnnot` it becomes (GB/T 33190 18.2.3). */
export interface OFDSealPlacementStamp {
  /** Owning Document entry, so multi-document packages stay unambiguous. */
  readonly document: string;
  /** OFD page ID (`ST_RefID`). */
  readonly pageRef: string;
  /** Outer box of the complete appearance, `ST_Box` in page millimetres. */
  readonly boundary: string;
  /** Clip inside the appearance, `ST_Box` in appearance-local millimetres. */
  readonly clip?: string;
}

/**
 * Where an every-page seal sits, as distances to the page edges nearest to it, so pages of other sizes and orientations
 * keep the same margins (a seal near the lower-right corner stays there on landscape pages). The seal is never scaled
 * or rotated.
 */
export interface OFDSealPlacementAnchor {
  /** Vertical page edge measured from. */
  readonly horizontal: "left" | "right";
  /** Horizontal page edge measured from. */
  readonly vertical: "top" | "bottom";
  /** Distance from that vertical edge to the seal's near side, in millimetres. */
  readonly x: number;
  /** Distance from that horizontal edge to the seal's near side, in millimetres. */
  readonly y: number;
}

/** How a group of stamps was laid out, so an editor can lay it out again after pages change. */
export type OFDSealPlacementKind = "single" | "riding" | "every-page" | "area";

/** Stamps placed in one operation; signed together they become one signature. */
export interface OFDSealPlacementGroup {
  /** Identity unique in the file. */
  readonly id: string;
  /** Layout that produced the stamps. */
  readonly kind: OFDSealPlacementKind;
  /** Signer role, such as 甲方. */
  readonly role?: string;
  /** Seal or signature material chosen for the group, by source and identity. */
  readonly seal?: { readonly source: string; readonly id: string };
  /** Physical size of the complete appearance in millimetres. */
  readonly size: { readonly width: number; readonly height: number };
  /** Riding-seal parameters: edge, zero-based page range and distance from the top in millimetres. */
  readonly riding?: {
    readonly edge: "left" | "right";
    readonly from: number;
    readonly to: number;
    readonly top: number;
  };
  /** Every-page parameters: which pages, as zero-based indexes. */
  readonly pages?: readonly number[];
  /** Every-page position as edge distances, so every page keeps the same margins whatever its size. */
  readonly anchor?: OFDSealPlacementAnchor;
  /** Every-page rule the pages came from, so pages added or removed later are covered by the same rule. */
  readonly pageRule?: "all" | "odd" | "even";
  /** Form signature area the group snaps to. */
  readonly signatureAreaId?: string;
  /** Expanded per-page stamps. */
  readonly stamps: readonly OFDSealPlacementStamp[];
}

/** Placement data exchanged with signing platforms before signing. */
export interface OFDSealPlacements {
  /** Format name. */
  readonly format: "quirekit.ofd.seal-placements";
  /** Format version. */
  readonly version: 1;
  /** Unit of every number and box: always millimetres. */
  readonly unit: "mm";
  /** The document the placements were made for. */
  readonly document: {
    /** DocID, when the document declares one. */
    readonly docId?: string;
    /** Page count, for checking. */
    readonly pageCount: number;
    /** `sha256:` digest of the package bytes the placements were exported from. */
    readonly fingerprint?: string;
  };
  /** Placement groups. */
  readonly groups: readonly OFDSealPlacementGroup[];
}

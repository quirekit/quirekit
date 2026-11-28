/** Image bytes stored as a document media resource. */
export interface OFDDocumentMediaImage {
  /** Complete PNG or JPEG file. */
  readonly data: Uint8Array;
  /** Declared media format, matching the bytes. */
  readonly format: "PNG" | "JPEG";
}

/**
 * Adds or removes one image resource of the document (a `MultiMedia` in its `DocumentRes`), which any page or template
 * page of the document can draw by its ID. Deduplicating equal images is the caller's choice: each added resource is
 * stored as given.
 */
export interface OFDSetDocumentMediaChange {
  /** Native structure operation. */
  readonly type: "set-document-media";
  /** Owning Document entry. */
  readonly documentPath: string;
  /** Resource ID: above the document's ID maximum when adding, an existing document media resource when removing. */
  readonly id: string;
  /** Image to add, or null to remove the resource and its file; removing refuses while anything still references it. */
  readonly image: OFDDocumentMediaImage | null;
}

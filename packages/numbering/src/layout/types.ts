/** Paragraph indentation; null fields are not set. */
export interface IndentationFields<T> {
  /** Indent of the paragraph on its starting side. */
  readonly start: T | null;
  /** Indent of the paragraph on its ending side. */
  readonly end: T | null;
  /** Indent of the first line from the start, negative for a hanging one. */
  readonly firstLine: T | null;
}

/** Tab stop a marker's following tab can reach. */
export interface MarkerTabStop {
  /** Distance from the paragraph's origin. */
  readonly position: number;
  /** Stop alignment; `clear` removes the earlier stops at the position and `bar` does not stop the text. */
  readonly alignment: string;
}

/** Where the text after a marker's tab starts. */
export interface MarkerTab {
  /** Distance from the paragraph's origin. */
  readonly position: number;
  /** A stop set for the paragraph, or the document's default interval. */
  readonly source: "stop" | "default-grid";
}

/** Size a picture bullet declares, in points. */
export interface MarkerPicture {
  /** Declared width. */
  readonly widthPt?: number | undefined;
  /** Declared height. */
  readonly heightPt?: number | undefined;
}

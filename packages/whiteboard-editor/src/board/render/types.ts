/** Projection of a scene, independent of document preferences. */
export interface PaintOptions {
  /** Optional brush implementations provided by this surface. */
  inks?: import("@quirekit/whiteboard-core").InkRenderers | undefined;
  /** Only live screen projection may supply resolved file information. */ fileViews?: ReadonlyMap<string, import("../files/types").WhiteboardFileResolution>;
  /** Locale for ephemeral and placeholder file labels. */ english?: boolean;
  /** Scene-space exclusion for the active pixel eraser. */ inkClip?: Path2D | undefined;
  /** Objects pending one erase gesture. */ erasing?: ReadonlySet<string> | undefined;
  /** Ready image resources by file ID. */ images?: ReadonlyMap<string, HTMLImageElement>;
  /** Dark-mode ink on a dark canvas. */ dark?: boolean;
  /** Current interactive note, omitted during export. */ window?: {id:string; minimized:boolean; inside:boolean} | undefined;
  /** Render static website labels. */ print?: boolean;
}

import type { WhiteboardElement, WhiteboardScene } from "@quirekit/whiteboard";

/** Scene or viewport position in CSS pixels. */
export interface Point {
  /** Horizontal offset. */ x: number;
  /** Vertical offset. */ y: number;
}
/** Axis-aligned scene extent. */
export interface Box extends Point {
  /** Positive horizontal span. */ width: number;
  /** Positive vertical span. */ height: number;
}
/** Viewport translation after applying uniform zoom. */
export interface Camera extends Point {
  /** CSS pixels per scene unit. */ k: number;
  /** Zoom to restore when a temporarily constrained selection has room again. */ preferredZoom?: number;
  /** Continue fitting the whole page until manual navigation or editing. */ fitted?: boolean;
}
/** Manual camera bookmark independent of the size of the editor. */
export interface ViewAnchor {
  /** Scene point visible at the viewport center. */ point: Point;
  /** User-controlled zoom. */ k: number;
}

export type Item = WhiteboardElement;
export type Scene = Omit<WhiteboardScene, "elements"> & { readonly elements: readonly Item[]; readonly quirekitWorkshop?: import('../workshop/types').WorkshopRecords };
/** Path family for the next arrow gesture. */
export type ArrowStyle = "corner" | "straight" | "arc" | "loop" | "swoop";
/** Drawing presets share native free-draw geometry and keep individual ink settings. */
export type Brush = "pen" | "brush" | "marker" | "highlighter" | "pencil" | "calligraphy" | "watercolor"
  | "fountain" | "inkWash" | "chalk" | "crayon" | "dry" | "flat" | "spray";

/** Local tool state. The document carries only the samples and response needed to repaint a stroke. */
export type PenSettings = {
  /** Follow hardware until the user explicitly chooses an input policy. */
  penOnly: boolean | null;
  /** Pressure response from uniform to pronounced. */
  pressure: number;
  /** Amount of spatial noise removal. */
  smoothing: number;
  /** Record the nib's inclination. */
  tilt: boolean;
  /** Holding a line still previews a straight stroke. */
  straighten: boolean;
  /** Erase only the part of the ink under the nib. */
  partial: boolean;
  /** Shared eraser diameter measured in CSS pixels. */
  eraserSize: number;
  /** Saved local brush combinations. */
  presets: { brush: string; width: number; color: string; pressure: number; smoothing: number; tilt: boolean }[];
};
export type Tool =
  | "selection"
  | "lasso"
  | "multi"
  | "hand"
  | "note"
  | "rectangle"
  | "diamond"
  | "ellipse"
  | "arrow"
  | "line"
  | "freedraw"
  | "text"
  | "laser"
  | "eraser"
  | "image"
  | "embeddable"
  | "frame"
  | (string & {});

/** Visible ink at the time the fragment was cut. Position and subsequent resizing belong to the element. */
export type InkMask = {
  /** Original nib family. */ brush: Brush;
  /** Original nib diameter. */ width: number;
  /** Original visible width. */ w: number;
  /** Original visible height. */ h: number;
  /** Alternating local x/y coordinates. The first ring encloses the remaining holes. */ rings: number[][];
};

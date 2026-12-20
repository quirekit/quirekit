import type { SlideData } from "../_internal-symbols.ts";

/** Drawing bounds in CSS pixels at 96 dpi. */
export interface Box {
  /** Left edge. */
  x: number;
  /** Top edge. */
  y: number;
  /** Horizontal extent. */
  width: number;
  /** Vertical extent. */
  height: number;
}

/** Input for converting a supported Mermaid diagram into native PowerPoint objects. */
export interface SlideMermaidOptions extends Box {
  /** Plain Mermaid source with no executable directives. */
  source: string;
  /** Group the newly inserted objects for whole-diagram resizing. Individual shapes stay editable inside. */
  group?: boolean | undefined;
}

/** A validated insertion, applied in source order to preserve the stacking order. */
export type DrawStep = (slide: SlideData) => void;

/** One addressable Office shape. */
export interface Vertex {
  /** Stable Mermaid identifier used by subsequent edges. */
  id: string;
  /** Visible text, distinct from the identifier. */
  label: string;
  /** DrawingML preset geometry. */
  preset: "rect" | "roundRect" | "diamond" | "ellipse" | "flowChartTerminator";
}

/** One native connector and its optional editable label. */
export interface Edge {
  /** Source vertex identifier. */
  from: string;
  /** Destination vertex identifier. */
  to: string;
  /** Include a directional tail marker. */
  arrow: boolean;
  /** Class relationship decoration, independent of rank direction. */
  marker?: "triangle" | "diamond" | "arrow";
  /** Which end carries a class marker. */
  end?: "head" | "tail";
  /** Draw an indirect dependency. */
  dashed?: boolean;
  /** Visible connector text. */
  label: string;
}

/** One vertex of a connector path in slide pixels. */
export interface DiagramPoint {
  /** Distance from the left edge of the slide. */
  x: number;
  /** Distance from the top of the slide. */
  y: number;
}

/** Editable edge geometry between two native connection sites. */
export interface DiagramRoute extends Edge {
  /** Points in source-to-destination order. */
  points: DiagramPoint[];
  /** Native source site. */
  start: number;
  /** Native destination site. */
  endSite: number;
  /** Editable label box, if the edge has text. */
  caption?: Box;
}

/** Flowchart with explicit order and no executable directives. */
export interface Flow {
  /** Class graph: preserve member paragraphs and a separate type hierarchy. */
  classes?: boolean;
  /** Main axis, reversed for RL or BT. */
  direction: string;
  /** Vertices indexed in declaration order. */
  nodes: Map<string, Vertex>;
  /** Edges in source order. */
  edges: Edge[];
}

/** Layout in slide pixels with native cardinal connection sites. */
export type Placement = Box & Vertex;

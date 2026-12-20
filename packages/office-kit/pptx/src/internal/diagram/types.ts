import type { Emu } from '../../api/units.ts';

/** Families that have both layout geometry and a native definition. */
export const smartArtLayouts = ['hierarchy', 'list', 'process', 'cycle', 'grid'] as const;
export type SmartArtLayout = (typeof smartArtLayouts)[number];

/** Outline and frame of a new native diagram. */
export interface SmartArtOptions {
  /** Layout family. */
  layout: SmartArtLayout;
  /** Ordered labels. One-based levels may increase by at most one at a time. */
  nodes: readonly { text: string; level?: number }[];
  /** Left edge on the slide. */
  x: Emu;
  /** Top edge on the slide. */
  y: Emu;
  /** Positive width. */
  w: Emu;
  /** Positive height. */
  h: Emu;
}

/** A native diagram point in outline order. */
export interface SmartArtNode {
  /** Stable dgm:pt modelId, independent of duplicate labels and the current row. */
  id: string;
  /** Null denotes the data-model root. */
  parent: string | null;
  /** One-based hierarchy depth. */
  level: number;
  /** One-based order among siblings. */
  position: number;
  /** Visible label of this data point. */
  text: string;
  /** True for an assistant rather than a standard point. */
  assistant: boolean;
}

/** Readable model of a native diagram frame. */
export interface SmartArtModel {
  /** Supported editing family, or null for an opaque layout. */
  family: SmartArtLayout | null;
  /** Name from the diagram layout definition. */
  layout: string;
  /** Ordered rows, excluding presentation and transition points. */
  nodes: SmartArtNode[];
  /** Authored runs in data-part order for one-based label editing. */
  labels: { label: number; text: string; id: string; run: number }[];
  /** Whether parent relationships form a hierarchy supported by the reflow writer. */
  canReflow: boolean;
  /** Whether the data part has a related native drawing cache. */
  hasDrawing: boolean;
}

/** A literal replacement using offsets into an unchanged native label. */
export interface SmartArtTextEdit {
  /** Stable id of the data point, independent of the cached shape. */
  id: string;
  /** Entire logical label when the offsets were measured. */
  before: string;
  /** UTF-16 start offset, inclusive. */
  start: number;
  /** UTF-16 end offset, exclusive. */
  end: number;
  /** Literal insertion, inheriting the first matched run's properties. */
  text: string;
}

/** Single-operation edits. Structure edits explicitly reflow the diagram. */
export type SmartArtEdit =
  | { op: 'replace'; edits: readonly SmartArtTextEdit[] }
  | { op: 'text'; id: string; text: string; before?: string; run?: number }
  | { op: 'add'; parent: string | null; text: string; position?: number }
  | { op: 'move'; id: string; parent: string | null; position?: number }
  | { op: 'remove'; id: string }
  | { op: 'layout'; layout: SmartArtLayout }
  | { op: 'reflow' };

/** Layout box in diagram-local EMU. */
export interface DiagramBox extends SmartArtNode {
  /** Topology for branches and colours. */
  family?: SmartArtLayout;
  /** Left edge. */
  x: number;
  /** Top edge. */
  y: number;
  /** Width. */
  w: number;
  /** Height. */
  h: number;
}

import type { DrawingFrame, DrawingLineEnd, DrawingPresetName } from "@quirekit/drawing-geometry";
import type { WorkbookDrawingAction, WorkbookDrawingChange, WorkbookPlacedDrawing } from "../drawing/types";
import type { WorkbookDrawingPoint } from "../types";

/** Preset path identifier, with an independent text box creation mode. */
export type WorkbookShapePreset = DrawingPresetName | "textBox";

/** Solid paint and uniform editable text of a worksheet shape. */
export interface WorkbookShapeStyle {
  /** Opaque RGB fill, or null for transparent. */
  readonly fill: string | null;
  /** Opaque RGB outline, or null when absent. */
  readonly stroke: string | null;
  /** Unscaled CSS pixels. */
  readonly strokeWidth: number;
  /** Text paint in opaque RGB. */
  readonly color: string;
  /** Optional font family. */
  readonly font?: string | undefined;
  /** Text size in points. */
  readonly size: number;
  /** Uniform bold state. */
  readonly bold?: boolean | undefined;
  /** Uniform italic state. */
  readonly italic?: boolean | undefined;
  /** Paragraph alignment in the visible text region. */
  readonly horizontal: "left" | "center" | "right";
  /** Alignment along the height of the text region. */
  readonly vertical: "top" | "center" | "bottom";
}

/** One end attached to a standard connection site on a shape in the same worksheet. */
export interface WorkbookShapeConnection {
  /** Stable ID of the target shape or text box. */
  readonly shapeId: string;
  /** Zero-based DrawingML connection site index for the target's preset. */
  readonly site: number;
}

/** Directed open path and optional paint and binding at each end. */
export interface WorkbookShapeConnector {
  /** True when the start of the path is on the right. */
  readonly flipHorizontal?: boolean | undefined;
  /** True when the start of the path is at the bottom. */
  readonly flipVertical?: boolean | undefined;
  /** Marker at the first path point. */
  readonly headEnd?: DrawingLineEnd | undefined;
  /** Marker at the last path point. */
  readonly tailEnd?: DrawingLineEnd | undefined;
  /** Bound path origin, when present. */
  readonly startConnection?: WorkbookShapeConnection | undefined;
  /** Bound path destination, when present. */
  readonly endConnection?: WorkbookShapeConnection | undefined;
}

/** Partial connector changes with explicit marker or connection removal. */
export type WorkbookShapeConnectorPatch = Omit<WorkbookShapeConnector, "headEnd" | "tailEnd" | "startConnection" | "endConnection"> & {
  /** New first marker, or null to remove it. */
  readonly headEnd?: (Pick<DrawingLineEnd, "type"> & Partial<Pick<DrawingLineEnd, "width" | "length">>) | null | undefined;
  /** New last marker, or null to remove it. */
  readonly tailEnd?: (Pick<DrawingLineEnd, "type"> & Partial<Pick<DrawingLineEnd, "width" | "length">>) | null | undefined;
  /** New origin attachment, or null for a free start. */
  readonly startConnection?: WorkbookShapeConnection | null | undefined;
  /** New destination attachment, or null for a free end. */
  readonly endConnection?: WorkbookShapeConnection | null | undefined;
};

/** Positions in native drawing path order. */
export interface WorkbookConnectorEndpoints {
  /** Path origin in cell coordinates. */
  readonly start: WorkbookDrawingPoint;
  /** Path destination in cell coordinates. */
  readonly end: WorkbookDrawingPoint;
}

/** Projected directed path in a host's worksheet coordinate space. */
export interface WorkbookConnectorFrame {
  /** Visible frame enclosing the two path endpoints. */
  readonly frame: DrawingFrame;
  /** Whether the start lies to the right of the end. */
  readonly flipHorizontal: boolean;
  /** Whether the start lies below the end. */
  readonly flipVertical: boolean;
}

/** Shape or text box placed above worksheet cells. */
export interface WorkbookFloatingShape extends WorkbookPlacedDrawing {
  /** Display name. */
  readonly name: string;
  /** Optional alternative text retained from the source file. */
  readonly alt?: string | undefined;
  /** Original standard preset, using the textbox variant for rectangle frames. */
  readonly preset: WorkbookShapePreset;
  /** Plain text with LF-separated paragraphs. */
  readonly text: string;
  /** Appearance and uniform character formatting. */
  readonly style: WorkbookShapeStyle;
  /** Known constant DrawingML adjustments in the preset's native units. */
  readonly adjustments?: Readonly<Record<string, number>> | undefined;
  /** Independent line or connector metadata, if this shape is a native connection object. */
  readonly connector?: WorkbookShapeConnector | undefined;
}

/** Canonical change to one shape in a workbook revision. */
export type WorkbookShapeChange = WorkbookDrawingChange<WorkbookFloatingShape>;
/** One shape mutation, including partial updates to uniform style. */
export type WorkbookShapeAction = WorkbookDrawingAction<WorkbookFloatingShape,
  Partial<Omit<WorkbookFloatingShape, keyof WorkbookPlacedDrawing | "style" | "connector">
    & Pick<WorkbookFloatingShape, "anchor" | "rotation"> & { style: Partial<WorkbookShapeStyle>; connector: WorkbookShapeConnectorPatch }>>;

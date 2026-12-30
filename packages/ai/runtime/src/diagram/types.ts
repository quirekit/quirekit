import type { QuireAiModelPort } from "../manager/transform/types";

/** Diagram forms the model can draw from a passage. */
export type QuireAiDiagramKind = "mindMap" | "flowchart";

/** A request to draw one passage as an editable diagram. */
export interface QuireAiDiagramRequest {
  /** Diagram form to produce. */
  readonly kind: QuireAiDiagramKind;
  /** Source passage, typically the reader's selection. */
  readonly text: string;
  /** JSON Schema of the diagram patch, published by the diagram package. */
  readonly schema: object;
  /** Host-supplied completion port shared with other QuireKit model tasks. */
  readonly model: QuireAiModelPort;
  /** Lifetime of the request. */
  readonly signal: AbortSignal;
}

/** Minimal local geometry for the objects painted in a single preview. */
export type WhiteboardNoteFact = {
  readonly kind: string;
  readonly bounds: readonly [number, number, number, number];
  /** Number of strokes represented by a locally detected handwritten line. */
  readonly strokes?: number;
  readonly text?: string;
  readonly from?: number;
  readonly to?: number;
};
/** The model cannot request document operations or choose block attributes. */
export type WhiteboardNoteBlock = {
  readonly kind: "paragraph" | "task" | "uncertain";
  readonly text: string;
  readonly sources: readonly number[];
};
export type WhiteboardNote = { readonly title: string; readonly blocks: readonly WhiteboardNoteBlock[] };

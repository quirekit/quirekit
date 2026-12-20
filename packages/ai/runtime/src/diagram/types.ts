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

import type { FlowchartDialogProps } from "@quirekit/flow-editor-react";
import type { MindMapDialogProps } from "@quirekit/mind-editor-react";
import type { TextDiagramDialogProps } from "@quirekit/text-diagram-editor-react";
import type { WhiteboardDialogProps } from "@quirekit/whiteboard-editor-react";

/** Open a captured, validated request for the source document's current lifetime. */
export type GraphicLauncher<R> = (request:R,host:Document,signal:AbortSignal)=>Promise<{close():void}>;

/** Native React implementations for the portable graphic workspace contract. */
export interface GraphicDialogs {
  /** Diagram source and matching renderer. */ textDiagram:GraphicLauncher<TextDiagramDialogProps["request"]>;
  /** Editable flowchart. */ flowchart:GraphicLauncher<FlowchartDialogProps["request"]>;
  /** Mind map and its document-specific recovery state. */ mindMap:GraphicLauncher<MindMapDialogProps["request"]>;
  /** Whiteboard and its document-specific drafts. */ whiteboard:GraphicLauncher<WhiteboardDialogProps["request"]>;
}

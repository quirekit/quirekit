import { lazy } from "react";

/** Keep native editors behind their individual async boundaries across document hosts. */
export const FlowchartDialog = lazy(()=>import("@quirekit/flow-editor-react").then(m=>({default:m.FlowchartDialog})));
export const MindMapDialog = lazy(()=>import("@quirekit/mind-editor-react").then(m=>({default:m.MindMapDialog})));
export const TextDiagramDialog = lazy(()=>import("@quirekit/text-diagram-editor-react").then(m=>({default:m.TextDiagramDialog})));
export const WhiteboardDialog = lazy(()=>import("@quirekit/whiteboard-editor-react").then(m=>({default:m.WhiteboardDialog})));
export const WhiteboardRename = lazy(()=>import("@quirekit/whiteboard-editor-react").then(m=>({default:m.WhiteboardRename})));

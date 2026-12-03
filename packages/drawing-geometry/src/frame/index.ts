export { resizeDrawingFrame } from "./resize";
export { moveDrawingFrame, rotateDrawingFrame } from "./transform";
export { drawingFrameRotation, projectDrawingInkBounds, rotatedDrawingBounds, transformDrawingPoint } from "./projection";
export type { DrawingFrame, DrawingFrameMatrix, DrawingFramePoint, DrawingFrameRect, DrawingResizeHandle } from "./types";
export { mergeDrawingOverflow, outsetDrawingFrameRect, resolveDrawingOutsideOutline } from "./outline";
export type { DrawingOutsideOutline, DrawingOverflow } from "./outline";

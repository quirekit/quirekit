export { drawingPresetNames } from "./presets/names";
export { isDrawingPreset, isLineDrawingPreset, isOpenDrawingPreset, readDrawingAdjustments } from "./presets/catalog";
export type { DrawingPresetName, DrawingPathFill } from "./presets/types";
export { drawingConnectionSiteCount, resolveDrawingConnectionSites, resolveDrawingPreset } from "./evaluation/resolve";
export { resolveDrawingCustomGeometry } from "./evaluation/custom";
export { applyDrawingLineEnds, resolveDrawingLineEnd, resolveDrawingLinePath } from "./line-ends";
export type { DrawingLineEndMarker, DrawingLineEndPlacement, DrawingLinePathOptions, ResolvedDrawingLineEnd, ResolvedDrawingLinePath } from "./line-ends";
export { drawingShapeCatalog } from "./catalog";
export type { DrawingShapeCatalogGroup, DrawingShapeCatalogItem } from "./catalog";
export type { DrawingConnectionSite, DrawingCustomGeometry, DrawingGeometryPoint, DrawingGeometrySegment, ResolvedDrawingPath, ResolvedDrawingGeometry } from "./evaluation/types";
export { resolveDrawingAdjustmentHandles } from "./adjustments/resolve";
export { solveDrawingAdjustment } from "./adjustments/solve";
export type { DrawingAdjustmentAxis, DrawingAdjustmentHandle, DrawingAdjustmentRequest } from "./adjustments/types";
export {
  drawingDashPresets, drawingPatternPresets, drawingStrokeDashPresets, formatDrawingPaintColor, isDrawingStrokeDash, projectDrawingFramePoint,
  readDrawingPatternRows, readDrawingStrokeDash, resolveDrawingDash,
  resolveDrawingGradient, resolveDrawingPaintEffects, resolveOutlineGradientFacets, resolveRectGradientFacets
} from "./paint";
export type { DrawingDashPreset, DrawingGradientFacet, DrawingGradientPlacement, DrawingPaintEffects, DrawingPaintPoint, DrawingPaintRect, DrawingPaintTransform, DrawingResolvedGradient, DrawingResolvedPattern, DrawingResolvedShadow, DrawingStrokeLine } from "./paint";
export type {
  DrawingAppearance, DrawingExtent, DrawingFill, DrawingGradient, DrawingGradientFocus, DrawingGradientStop, DrawingPatternFill, DrawingShadow, DrawingKind, DrawingLineEnd, DrawingPayload, DrawingShapeGeometry, DrawingShapePath,
  DrawingShapePoint, DrawingShapeSegment, DrawingShapeTextRect, DrawingStroke, DrawingStrokeDash, DrawingTextBody, DrawingTextFrameGrowth, DrawingTextInsets, DrawingTextWarp, DrawingTextWritingMode,
  DrawingTransform, DrawingEmbeddedReference, DrawingEmbeddedReplacement, DrawingEmbeddedPresentation
} from "./model/types";
export type {
  DrawingAnchor, DrawingAnchorAlignedPosition, DrawingAnchorHorizontalAlignment, DrawingAnchorHorizontalPosition,
  DrawingAnchorHorizontalReference, DrawingAnchorInput, DrawingAnchorLayoutMode, DrawingAnchorMovement,
  DrawingAnchorOffsetPosition, DrawingAnchorPatch, DrawingAnchorVerticalAlignment, DrawingAnchorVerticalPosition,
  DrawingAnchorVerticalReference, DrawingWrap, DrawingWrapContour, DrawingWrapContourPath, DrawingWrapContourPoint,
  DrawingWrapDistances, DrawingWrapInput, DrawingWrapMode, DrawingWrapSide
} from "./model/anchor";
export type { DrawingResizePolicy, DrawingResizeWidthSnap } from "./model/resize/types";
export { drawingFrameRotation, projectDrawingInkBounds, rotatedDrawingBounds, transformDrawingPoint, mergeDrawingOverflow, moveDrawingFrame, outsetDrawingFrameRect, resizeDrawingFrame, resolveDrawingOutsideOutline, rotateDrawingFrame } from "./frame";
export type { DrawingFrame, DrawingFrameMatrix, DrawingFramePoint, DrawingFrameRect, DrawingOutsideOutline, DrawingOverflow, DrawingResizeHandle } from "./frame";
export { createDrawingAnchorMovementPlacement, deriveDrawingAnchorMovement, resolveDrawingOffsetPlacement } from "./model/placement";
export type { DrawingOffsetPlacement, DrawingPlacementOrigin, DrawingPlacementReferenceChoice, DrawingPlacementReferences } from "./model/placement";
export * from "./text-warp";

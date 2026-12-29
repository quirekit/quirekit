export { paintMessage, type PaintMessage } from "./copy";
export { changePaintFillKind, paintOpacity, paintTransparency, projectPaintFill, readPaintColor } from "./fill";
export {
  addPaintStop, changePaintGradientType, changePaintStart, createPaintGradientPresets, editPaintStop, minimumPaintStops, movePaintStopKey,
  paintStopPosition, removePaintStop, type PaintStopEdit
} from "./gradient";
export { paintGradientImage } from "./image";
export { defaultPaintOutline, defaultPaintShadow, paintCompounds, paintDashes, paintOutlineKinds, paintShadowKinds } from "./line";
export { describePaintFill, describePaintOutline, describePaintShadow } from "./summary";
export type * from "./types";

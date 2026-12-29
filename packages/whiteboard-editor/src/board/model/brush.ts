import { whiteboardRecord } from "@quirekit/whiteboard";
import type { Brush, Item } from "./types";

/** The document vocabulary includes ink from workspaces with additional renderers. */
export const basicBrushes = ["pen", "brush", "marker", "highlighter", "pencil"] as const satisfies readonly Brush[];
export const brushes: readonly Brush[] = ["pen", "brush", "marker", "highlighter", "pencil", "calligraphy", "watercolor",
  "fountain", "inkWash", "chalk", "crayon", "dry", "flat", "spray"];

/** @param item - Editable freehand stroke. @returns Named preset, or the original pressure behavior of an imported stroke. */
export function brushOf(item: Item): Brush {
  const raw = whiteboardRecord(item.customData) && item.customData.quirekitBrush;
  return (
    brushes.find((name) => name === raw) ??
    (item.simulatePressure === false && Array.isArray(item.pressures) && item.pressures.length ? "brush" : "pen")
  );
}

/** @param item - Source stroke. @param brush - Pen family. @param ink - Width and pigment for that preset.
 * @returns A native stroke retaining pressure samples and foreign metadata when restyled.
 */
export function applyBrush(item: Item, brush: Brush, ink: { color: string; width: number }): Item {
  return {
    ...item,
    customData: {
      ...(whiteboardRecord(item.customData) ? item.customData : {}),
      quirekitBrush: brush,
      ...((brush === "inkWash" || brush === "fountain") && { quirekitNib: 1 })
    },
    strokeWidth: ink.width,
    strokeColor: ink.color,
    opacity: brush === "highlighter" ? 42 : 100
  };
}

/** @returns Per-board preset settings, independent of shape and connector styles. */
export function brushDefaults() {
  return {
    pen: { color: "#263750", width: 3 },
    brush: { color: "#263750", width: 8 },
    marker: { color: "#263750", width: 10 },
    pencil: { color: "#424657", width: 5 },
    calligraphy: { color: "#243046", width: 12 },
    watercolor: { color: "#398bc9", width: 24 },
    fountain: { color: "#233c65", width: 4 },
    inkWash: { color: "#1f2937", width: 16 },
    chalk: { color: "#486fac", width: 12 },
    crayon: { color: "#e67c38", width: 14 },
    dry: { color: "#9e4a34", width: 18 },
    flat: { color: "#24796c", width: 20 },
    spray: { color: "#4f61bf", width: 24 },
    highlighter: { color: "#ffcf18", width: 18 }
  };
}

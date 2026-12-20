import { pathPreset, slideWarpShape } from "./shapes.ts";
import type { PptxWarpShape } from "./types.ts";

/**
 * @param shape - Path descriptor.
 * @param adjust - First handle in DrawingML units, or null for the preset default.
 * @returns The public slide descriptor with the evaluated baseline.
 */
export function withArc(shape: PptxWarpShape, adjust: number | null): PptxWarpShape {
  if (shape.kind !== "path") return shape;
  const preset = shape.source?.preset ?? pathPreset(shape.path);
  return slideWarpShape(adjust === null ? { preset } : { preset, adjustments: { adj: adjust } }) ?? shape;
}

/**
 * Compatibility reader for callers with raw markup. The slide renderer reads
 * the namespace-aware shape tree directly, including the second guide.
 * @param shapeXml - Shape XML.
 * @returns First named adjustment or null.
 */
export function warpAdjust(shapeXml: string): number | null {
  const list = /<a:prstTxWarp\b[^>]*>([\s\S]*?)<\/a:prstTxWarp>/u.exec(shapeXml)?.[1] ?? "";
  for (const [guide] of list.matchAll(/<a:gd\b[^>]*>/gu)) {
    if (!/\sname=["']adj1?["']/u.test(guide)) continue;
    const value = /\sfmla=["']val\s+(-?\d+)["']/u.exec(guide)?.[1];
    if (value !== undefined && Number.isSafeInteger(Number(value))) return Number(value);
  }
  return null;
}

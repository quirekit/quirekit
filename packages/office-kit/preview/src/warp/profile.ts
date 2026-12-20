import { resolveDrawingTextWarp } from "@quirekit/drawing-geometry";
import type { PptxWarpProfile } from "./types.ts";

/** @param preset - Preset name. @param width - Width in pixels. @param height - Height in pixels. @returns Frame identity at OOXML precision. */
function frameKey(preset: string, width: number, height: number): string {
  return preset + "/" + Math.round(width * 9525) + "/" + Math.round(height * 9525);
}

/**
 * Compile independent endpoint observations for repeated slide templates.
 * Accept only a series of frame measurements. No glyph, URL, executable
 * expression or arbitrary displacement can be supplied through the profile.
 * @param rows - JSON records of preset, inner width and height in pixels, and zero-based omitted path ends.
 * @returns Lookup for the matching unadjusted slide geometry.
 */
export function createPptxWarpProfile(rows: unknown): PptxWarpProfile {
  const frames = new Map<string, readonly number[]>();
  if (!Array.isArray(rows) || rows.length > 1024) throw new RangeError("Use at most 1024 WordArt observations.");
  for (const row of rows) {
    const { preset, width, height, omitLast } = row ?? {};
    if (typeof preset !== "string" || !/^text(?:Arch(?:Up|Down)|Button|Circle)(?:Pour)?$|^textRing(?:Inside|Outside)$/u.test(preset) || !Number.isFinite(width) || !Number.isFinite(height)
      || width < 1 || height < 1 || width > 100000 || height > 100000
      || !Array.isArray(omitLast) || omitLast.length > 6 || omitLast.some(i => !Number.isInteger(i) || i < 0 || i >= 6)
      || new Set(omitLast).size !== omitLast.length) {
      throw new TypeError("Use a WordArt preset, inner width and height in px, and omitLast with zero-based path indices.");
    }
    const geometry = resolveDrawingTextWarp({ preset }, width, height);
    if (!geometry || omitLast.some(i => geometry.paths[i]?.segments[1]?.kind !== "bezier-curve-to")) {
      throw new RangeError("The measured path must be an elliptical WordArt boundary.");
    }
    const key = frameKey(preset, width, height);
    if (frames.has(key)) throw new TypeError("Duplicate WordArt frame.");
    frames.set(key, Object.freeze([...omitLast]));
  }
  return (preset, width, height) => frames.get(frameKey(preset, width, height));
}

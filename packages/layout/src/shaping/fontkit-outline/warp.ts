import type { Font } from "fontkit";
import { positionDrawingWarpInk, type DrawingGeometrySegment, type DrawingWarpInkRequest, type DrawingWarpInkSource } from "@quirekit/drawing-geometry";
import { convertFontKitPathCommands } from "./convert";

/**
 * Adapts already resolved font faces without opening resources or guessing
 * substitutions. The host owns exact matching, font lifetime and caching.
 * @param resolve - Returns the face used by the host measurer for this cluster.
 * @returns A baseline-relative outline provider for stories and slides.
 */
export function createFontKitWarpInkSource(resolve: (request: DrawingWarpInkRequest) => Font | undefined): DrawingWarpInkSource {
  return request => {
    const { text, size } = request;
    if (!text.trim()) return [];
    if (!(size > 0 && Number.isFinite(size)) || text.length > 64 || /[\p{Extended_Pictographic}\u200d\ufe0f]/u.test(text)) return;
    const face = resolve(request);
    if (!face || !(face.unitsPerEm > 0)) return;
    const run = face.layout(text);
    const scale = size / face.unitsPerEm;
    const result: DrawingGeometrySegment[] = [];
    let x = 0, y = 0;
    // Position marks and ligatures in font units first. Flip Y exactly once
    // when crossing from the font baseline to the host's downward axis.
    for (const [index, glyph] of run.glyphs.entries()) {
      const pos = run.positions[index];
      if (!pos || !glyph.id || glyph.path.commands.length + result.length > 8192) return;
      const segments = convertFontKitPathCommands(glyph.path.commands, scale, true);
      result.push(...positionDrawingWarpInk(segments, 1, (x + pos.xOffset) * scale, -(y + pos.yOffset) * scale));
      x += pos.xAdvance;
      y += pos.yAdvance;
    }
    return result.length ? result : undefined;
  };
}

import {
  measureDrawingWarpInk, positionDrawingWarpInk, readDrawingWarpInk, projectDrawingWarpGlyphs, resolveDrawingTextWarp,
  type DrawingWarpInkGlyph, type DrawingWarpInkSource
} from "@quirekit/drawing-geometry";
import type { QuireDisplayCommand, QuireRect } from "@quirekit/renderer";
import type { QuireTextWarpShape } from "./types";

type Text = Extract<QuireDisplayCommand, { kind: "text" | "glyph-run" }>;

/**
 * Replace only the paint of measured clusters. Content positions remain in
 * the straight story so entering text edit can restore its original geometry.
 *
 * Glyph contours wind consistently, so the nonzero rule fills ink that already
 * overlaps in the straight line, as Word does. The mirrored back of a ring
 * winds the other way and still leaves its crossings open.
 * @param commands - Ordered clusters from one text body.
 * @param shape - Resolved preset and adjustment guides.
 * @param area - Host-adjusted bounds in page coordinates.
 * @param source - Baseline-relative font outlines.
 * @returns Paint replacements, or undefined to keep one fallback for the batch.
 */
export function outlineWarpCommands(commands: readonly Text[], shape: QuireTextWarpShape, area: QuireRect,
  source: DrawingWarpInkSource | undefined): Map<Text, QuireDisplayCommand> | undefined {
  if (!source || shape.kind !== "envelope" || !shape.source || commands.length > 2048) return;
  const geometry = resolveDrawingTextWarp(shape.source, area.width, area.height);
  if (!geometry) return;
  const glyphs: DrawingWarpInkGlyph[] = [];
  for (const { text, origin, rect, font } of commands) {
    const size = readFontSize(font, rect.height);
    const segments = readDrawingWarpInk(source, { text, font, size, width: rect.width });
    if (!segments) return;
    glyphs.push({ line: Math.round(origin.y), x: origin.x, y: origin.y, width: rect.width, segments });
  }
  const projected = projectDrawingWarpGlyphs(geometry, glyphs);
  if (!projected) return;
  const result = new Map<Text, QuireDisplayCommand>();
  for (const [i, path] of projected.entries()) {
    const command = commands[i]!;
    if (!path.length) {
      result.set(command, command);
      continue;
    }
    const segments = positionDrawingWarpInk(path, 1, area.x, area.y);
    const rect = measureDrawingWarpInk(segments);
    if (!rect) return;
    const { id, layer, fillGradient, fillStyle, paintMode = "fill", strokeStyle, lineWidth, lineDash, shadow } = command;
    result.set(command, {
      kind: "path", id: id + ":warp-outline", rect, segments,
      ...(paintMode === "stroke" ? {} : { fillStyle, fillGradient }),
      ...(paintMode === "fill" ? {} : { strokeStyle: strokeStyle ?? fillStyle, lineWidth: lineWidth ?? 1, ...(lineDash && { lineDash }) }),
      ...(layer === undefined ? {} : { layer }), shadow,
      ...(command.range === undefined ? {} : { range: command.range }),
      ...(command.opacity === undefined ? {} : { opacity: command.opacity })
    });
  }
  return result;
}

/** @param font - CSS shorthand. @param fallback - Line height. @returns Font size in CSS pixels. */
export function readFontSize(font: string, fallback: number): number {
  return Number(/(\d+(?:\.\d+)?)px/u.exec(font)?.[1] ?? fallback);
}

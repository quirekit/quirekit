import type { DrawingWarpInkSource } from "@quirekit/drawing-geometry";
import { composeWarpCommands } from "./compound";
import { outlineWarpCommands, readFontSize } from "./outlines";
import {
  resolveQuirePointBounds, resolveQuireRectCorners, transformQuirePoint,
  type QuireAffineTransform, type QuireDisplayCommand, type QuireRect
} from "@quirekit/renderer";
import { prepareQuireClusterPaintNodes, prepareQuireUprightPaintNodes, standQuireUprightCommands, type QuireUprightPaintNode } from "../../../writing-mode/paint";
import { placeQuireWarpGlyphs } from "./place";
import { resolveQuireTextWarpShape } from "./shapes";
import type { QuireDrawingTextFrameGeometry } from "../types";
import type { QuirePlacedWarpGlyph, QuireTextWarp } from "./types";

/** Per-glyph paint a drawing story needs inside its content clip. */
export type QuireStoryGlyphPaint =
  | { /** `vertical-rl` content whose upright clusters stand back up. */ readonly kind: "upright" }
  | { /** Text bent by a preset warp. */ readonly kind: "warp"; /** Warp of the text body. */ readonly warp: QuireTextWarp;
      /** Whether an envelope keeps the width of its unwrapped lines instead of filling the text area. */
      readonly naturalWidth?: boolean;
      /** Offset from the straight vertically anchored story to its unshifted inner frame. */
      readonly frameOffsetY?: number };

/** Text paint commands a warp moves glyph by glyph. */
type TextCommand = Extract<QuireDisplayCommand, { kind: "text" | "glyph-run" }>;

/**
 * Chooses the per-glyph paint of a drawing story.
 *
 * @param geometry - Writing mode, warp and line policy of the text body.
 * @returns Upright paint for `vertical-rl`, warp paint for a drawn warp, otherwise undefined.
 */
export function resolveQuireStoryGlyphPaint(
  geometry: Pick<QuireDrawingTextFrameGeometry, "writingMode" | "warp" | "preserveInlineExtent">
): QuireStoryGlyphPaint | undefined {
  if (geometry.writingMode === "vertical-rl") return { kind: "upright" };
  const { warp, preserveInlineExtent } = geometry;
  if (warp === undefined || !isQuireTextWarpDrawn(warp)) return undefined;
  return { kind: "warp", warp, ...(preserveInlineExtent ? { naturalWidth: true } : {}) };
}

/**
 * Splits story text so each glyph its paint moves on its own paints as its own fragment.
 *
 * @param nodes - Story content nodes.
 * @param paint - Glyph paint of the story.
 * @returns Nodes ready for paint.
 */
export function prepareQuireStoryGlyphNodes<Node extends QuireUprightPaintNode>(
  nodes: readonly Node[],
  paint: QuireStoryGlyphPaint
): readonly Node[] {
  return paint.kind === "upright" ? prepareQuireUprightPaintNodes(nodes, "vertical-rl")
    : prepareQuireClusterPaintNodes(nodes, (cluster) => cluster);
}

/**
 * @param warp - Text warp.
 * @returns Whether the warp bends text rather than drawing it straight.
 */
export function isQuireTextWarpDrawn(warp: QuireTextWarp): boolean {
  return resolveQuireTextWarpShape(warp.preset, warp.adjustments) !== undefined;
}

/**
 * Applies a story's per-glyph paint to the commands painted in its content clip.
 *
 * @param source - Story commands in story coordinates.
 * @param paint - Glyph paint, if any.
 * @param area - Text area the warp fills.
 * @param outline - Optional local glyph contours for envelope projection.
 * @returns Commands with upright clusters stood up or glyphs bent along the warp.
 */
export function paintQuireStoryGlyphCommands(
  source: readonly QuireDisplayCommand[],
  paint: QuireStoryGlyphPaint | undefined,
  area: QuireRect,
  outline?: DrawingWarpInkSource
): readonly QuireDisplayCommand[] {
  if (paint === undefined) return source;
  if (paint.kind === "upright") return standQuireUprightCommands(source);
  const shape = resolveQuireTextWarpShape(paint.warp.preset, paint.warp.adjustments);
  if (shape === undefined) return source;
  const commands = dropTextLines(source);
  // Gather glyphs once across nested clips so lines are known before any glyph moves.
  const texts: TextCommand[] = [];
  const collect = (list: readonly QuireDisplayCommand[]) => list.forEach((command) => {
    if (command.kind === "clip") collect(command.commands);
    else if ((command.kind === "text" || command.kind === "glyph-run") && command.text !== "") texts.push(command);
  });
  collect(commands);
  if (!texts.length || area.width <= 0 || area.height <= 0) return commands;
  const sorted = [...texts].sort((a, b) => Math.round(a.origin.y) - Math.round(b.origin.y) || a.rect.x - b.rect.x);
  const baselines = new Map<number, number>();
  let left = Infinity, right = -Infinity, size = 0;
  // Envelopes stretch the straight lines over the text area. Single tracks use
  // the drawing center and reserve room for the rotated ends of an arch.
  const glyphs = sorted.map(command => {
    const y = Math.round(command.origin.y), fontSize = readFontSize(command.font, command.rect.height);
    if (!baselines.has(y)) baselines.set(y, baselines.size);
    left = Math.min(left, command.rect.x);
    right = Math.max(right, command.rect.x + command.rect.width);
    size = Math.max(size, fontSize);
    return { line: baselines.get(y)!, width: command.rect.width, size: fontSize };
  });
  if (right <= left) return commands;
  const extent = right - left;
  const arch = baselines.size === 1 && (shape.source?.preset === "textArchUp" || shape.source?.preset === "textArchDown");
  // A one-em side bearing at each end approximates Word's arch fitting.
  // Bound the reduction by the diameter-to-semicircle ratio for short labels.
  const ratio = arch ? Math.max(2 / Math.PI, extent / (extent + 2 * size)) : 1;
  const width = arch ? extent : shape.kind === "path" ? Math.min(area.width, extent + size / 2) : paint.naturalWidth ? extent : area.width;
  const x = shape.kind === "path" ? area.x + (area.width - width) / 2 : paint.naturalWidth ? left : area.x;
  const dy = arch ? Math.min(size * (1 - ratio), area.height * 0.12) : 0;
  const box = { x, y: area.y + (shape.source?.preset === "textArchDown" ? -dy : dy), width, height: area.height };
  const outlines = outlineWarpCommands(sorted, shape, box, outline);
  if (outlines) return composeWarpCommands(commands, outlines);
  const fitted = ratio === 1 ? glyphs : glyphs.map(g => ({ ...g, width: g.width * ratio, size: g.size * ratio }));
  const placements = placeQuireWarpGlyphs(fitted, box, shape);
  const byCommand = new Map(sorted.map((command, i) => [command, wrapGlyph(command, placements[i]!, ratio)]));
  const rewrite = (list: readonly QuireDisplayCommand[]): QuireDisplayCommand[] => list.map((command) => {
    if (command.kind === "clip") return { ...command, commands: rewrite(command.commands) };
    return byCommand.get(command as TextCommand) ?? command;
  });
  return rewrite(commands);
}

/**
 * Leaves out underlines, strikes and proofing marks, which would stay where the straight text was.
 *
 * @param commands - Story commands.
 * @returns Commands without text-decoration strokes, nested clips included.
 */
function dropTextLines(commands: readonly QuireDisplayCommand[]): readonly QuireDisplayCommand[] {
  return commands.flatMap<QuireDisplayCommand>((command) => command.kind === "clip" ? [{ ...command, commands: dropTextLines(command.commands) }]
    : command.id.includes(":text-decoration-") ? [] : [command]);
}

/**
 * Wraps one glyph command in a transformed clip moving its baseline center onto its placement.
 *
 * @param command - Single-glyph text command.
 * @param placed - Placement on the warp.
 * @param ratio - Uniform fit applied to both axes of the original glyph.
 * @returns Clip command painting the glyph warped.
 */
function wrapGlyph(command: TextCommand, placed: QuirePlacedWarpGlyph, ratio: number): QuireDisplayCommand {
  const size = readFontSize(command.font, command.rect.height);
  const anchor = { x: command.rect.x + command.rect.width / 2, y: command.origin.y };
  const a = placed.a * ratio, b = placed.b * ratio, c = placed.c * ratio, d = placed.d * ratio;
  const transform: QuireAffineTransform = { a, b, c, d,
    e: placed.x - (a * anchor.x + c * anchor.y), f: placed.y - (b * anchor.x + d * anchor.y) };
  const box = { x: command.rect.x - size, y: command.rect.y - size, width: command.rect.width + 2 * size, height: command.rect.height + 2 * size };
  return {
    id: `${command.id}:warp`, kind: "clip", rect: box, transform,
    visualBounds: resolveQuirePointBounds(resolveQuireRectCorners(box).map((point) => transformQuirePoint(point, transform))),
    commands: [command],
    ...(command.layer === undefined ? {} : { layer: command.layer })
  };
}

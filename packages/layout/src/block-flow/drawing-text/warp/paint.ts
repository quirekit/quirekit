import {
  resolveQuirePointBounds, resolveQuireRectCorners, transformQuirePoint,
  type QuireAffineTransform, type QuireDisplayCommand, type QuireRect
} from "@quirekit/renderer";
import { prepareQuireClusterPaintNodes, prepareQuireUprightPaintNodes, standQuireUprightCommands, type QuireUprightPaintNode } from "../../../writing-mode/paint";
import { placeQuireWarpGlyphs } from "./place";
import { resolveQuireTextWarpShape } from "./shapes";
import type { QuirePlacedWarpGlyph, QuireTextWarp } from "./types";

/** Per-glyph paint a drawing story needs inside its content clip. */
export type QuireStoryGlyphPaint =
  | { /** `vertical-rl` content whose upright clusters stand back up. */ readonly kind: "upright" }
  | { /** Text bent by a preset warp. */ readonly kind: "warp"; /** Warp of the text body. */ readonly warp: QuireTextWarp };

/** Text paint commands a warp moves glyph by glyph. */
type TextCommand = Extract<QuireDisplayCommand, { kind: "text" | "glyph-run" }>;

/**
 * Chooses the per-glyph paint of a drawing story.
 *
 * @param geometry - Writing mode and warp of the text body.
 * @returns Upright paint for `vertical-rl`, warp paint for a drawn warp, otherwise undefined.
 */
export function resolveQuireStoryGlyphPaint(
  geometry: { readonly writingMode?: string | undefined; readonly warp?: QuireTextWarp | undefined }
): QuireStoryGlyphPaint | undefined {
  if (geometry.writingMode === "vertical-rl") return { kind: "upright" };
  return geometry.warp !== undefined && isQuireTextWarpDrawn(geometry.warp) ? { kind: "warp", warp: geometry.warp } : undefined;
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
 * @param commands - Story commands in story coordinates.
 * @param paint - Glyph paint, if any.
 * @param area - Text area the warp fills.
 * @returns Commands with upright clusters stood up or glyphs bent along the warp.
 */
export function paintQuireStoryGlyphCommands(
  commands: readonly QuireDisplayCommand[],
  paint: QuireStoryGlyphPaint | undefined,
  area: QuireRect
): readonly QuireDisplayCommand[] {
  if (paint === undefined) return commands;
  if (paint.kind === "upright") return standQuireUprightCommands(commands);
  const shape = resolveQuireTextWarpShape(paint.warp.preset, paint.warp.adjustments);
  if (shape === undefined) return commands;
  // Gather glyphs once across nested clips so lines are known before any glyph moves.
  const texts: TextCommand[] = [];
  const collect = (list: readonly QuireDisplayCommand[]) => list.forEach((command) => {
    if (command.kind === "clip") collect(command.commands);
    else if ((command.kind === "text" || command.kind === "glyph-run") && command.text.trim() !== "") texts.push(command);
  });
  collect(commands);
  const baselines = [...new Set(texts.map((command) => Math.round(command.origin.y)))].sort((a, b) => a - b);
  const sorted = [...texts].sort((a, b) => a.origin.y - b.origin.y || a.rect.x - b.rect.x);
  // Word bends text over its own straight width, not the frame width: envelopes span the text exactly and
  // arcs follow an ellipse half a font size wider, centered in the area and as tall as it.
  const glyphs = sorted.map((command) => ({
    line: baselines.indexOf(Math.round(command.origin.y)), width: command.rect.width, size: readFontSize(command)
  }));
  const left = Math.min(...sorted.map((command) => command.rect.x));
  const right = Math.max(...sorted.map((command) => command.rect.x + command.rect.width));
  const width = shape.kind === "path" ? Math.min(area.width, right - left + Math.max(...glyphs.map((glyph) => glyph.size)) / 2) : right - left;
  const x = shape.kind === "path" ? area.x + (area.width - width) / 2 : left;
  const placements = placeQuireWarpGlyphs(glyphs, { x, y: area.y, width, height: area.height }, shape);
  const byCommand = new Map(sorted.map((command, index) => [command, placements[index]!]));
  const rewrite = (list: readonly QuireDisplayCommand[]): QuireDisplayCommand[] => list.map((command) => {
    if (command.kind === "clip") return { ...command, commands: rewrite(command.commands) };
    const placed = byCommand.get(command as TextCommand);
    return placed === undefined ? command : wrapGlyph(command as TextCommand, placed);
  });
  return rewrite(commands);
}

/**
 * Wraps one glyph command in a transformed clip moving its baseline center onto its placement.
 *
 * @param command - Single-glyph text command.
 * @param placed - Placement on the warp.
 * @returns Clip command painting the glyph warped.
 */
function wrapGlyph(command: TextCommand, placed: QuirePlacedWarpGlyph): QuireDisplayCommand {
  const size = readFontSize(command);
  const anchor = { x: command.rect.x + command.rect.width / 2, y: command.origin.y };
  const turn = placed.shear
    ? { a: 1, b: Math.tan(placed.angle), c: 0, d: 1 }
    : { a: Math.cos(placed.angle), b: Math.sin(placed.angle), c: -Math.sin(placed.angle), d: Math.cos(placed.angle) };
  const a = turn.a * placed.scaleX, b = turn.b * placed.scaleX, c = turn.c * placed.scaleY, d = turn.d * placed.scaleY;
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

/** @param command - Text command. @returns Its font size in CSS pixels. */
function readFontSize(command: TextCommand): number {
  return Number(/(\d+(?:\.\d+)?)px/u.exec(command.font)?.[1] ?? command.rect.height);
}

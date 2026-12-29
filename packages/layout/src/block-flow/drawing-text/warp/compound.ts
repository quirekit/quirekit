import { drawingWarpPaintGroups, measureDrawingWarpInk } from "@quirekit/drawing-geometry";
import type { QuireDisplayCommand, QuirePathCommand } from "@quirekit/renderer";

type Text = Extract<QuireDisplayCommand, { kind: "text" | "glyph-run" }>;

/** @param c - Original display command. @returns Whether the command can provide a projected glyph. */
function isText(c: QuireDisplayCommand): c is Text {
  return c.kind === "text" || c.kind === "glyph-run";
}

/** @param a - Previous cluster. @param b - Next cluster. @returns Whether the ink may share a path. */
function adjacent(a: Text, b: Text): boolean {
  const range = a.range?.to === b.range?.from || (a.range?.from === b.range?.from && a.range?.to === b.range?.to);
  return range && Math.round(a.origin.y) === Math.round(b.origin.y) && a.font === b.font
    && a.layer === b.layer && a.fillStyle === b.fillStyle && a.opacity === b.opacity && a.paintMode === b.paintMode
    && a.strokeStyle === b.strokeStyle && a.lineWidth === b.lineWidth && String(a.lineDash) === String(b.lineDash)
    && a.shadow === b.shadow && a.fillGradient === b.fillGradient;
}

/**
 * Combine contours only after projection. Each clip and intervening paint
 * operation ends a span, regardless of the order used to lay out the text.
 * @param commands - Original siblings in paint order.
 * @param outlines - Projected commands, with inkless spaces left unchanged.
 * @returns Commands in the same stacking contexts with continuous ink ranges.
 */
export function composeWarpCommands(commands: readonly QuireDisplayCommand[],
  outlines: ReadonlyMap<Text, QuireDisplayCommand>): QuireDisplayCommand[] {
  /** @param c - Original command. @returns Its projected path, if it has ink. */
  function path(c: QuireDisplayCommand): QuirePathCommand | undefined {
    const ink = isText(c) && outlines.get(c);
    return ink && ink.kind === "path" ? ink : undefined;
  }
  const groups = drawingWarpPaintGroups(commands,
    (a, b) => isText(a) && isText(b) && outlines.has(a) && outlines.has(b) && adjacent(a, b),
    c => path(c)?.rect, c => isText(c) && !!c.fillGradient);
  return groups.flatMap(group => {
    const first = group[0]!;
    if (first.kind === "clip") return [{ ...first, commands: composeWarpCommands(first.commands, outlines) }];
    if (group.length === 1) return [path(first) ?? first];
    const paths = group.map(path).filter((p): p is QuirePathCommand => !!p);
    if (!paths.length) return group;
    const segments = paths.flatMap(p => p.segments);
    const rect = measureDrawingWarpInk(segments);
    if (!rect) return paths;
    const last = group[group.length - 1]!;
    const range = first.range && last.range && { from: first.range.from, to: last.range.to };
    return [{ ...paths[0]!, segments, rect, ...(range && { range }) }];
  });
}

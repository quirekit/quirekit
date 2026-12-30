import { createWavyTextDecorationCommand } from "./decoration-wave";
import type { QuireDisplayCommand, QuireDocumentRange } from "@quirekit/renderer";
import type { QuireTextFragment } from "@quirekit/layout/text";
import { parseQuireFontPixelSize } from "@quirekit/layout/shaping";
import { resolveFragmentSegment } from "./fragment/segment";
import { resolveTextUnderlineGeometry } from "@quirekit/renderer/text-decoration";

/**
 * Compiles native underline styles into backend-neutral line/path commands.
 * @param commands - Output display list.
 * @param id - Stable paint identity.
 * @param fragment - Source baseline and caret geometry.
 * @param range - Visible segment in document coordinates.
 * @param localX - Segment offset inside the fragment.
 * @param width - Segment advance.
 * @param color - Resolved glyph color for automatic underline color.
 */
export function appendNativeUnderline(commands: QuireDisplayCommand[], id: string,
  fragment: QuireTextFragment, range: QuireDocumentRange, localX: number, width: number, color: string): void {
  const style = fragment.underline?.style ?? "single";
  if (style === "none" || width <= 0) return;
  const endOffset = fragment.underline?.endOffset;
  if (endOffset !== undefined && fragment.range.from + endOffset < range.to) {
    const end = fragment.range.from + endOffset;
    if (end <= range.from) return;
    range = { from: range.from, to: end };
    ({ localX, width } = resolveFragmentSegment(fragment, range));
  }
  if (style === "words") {
    // Logical whitespace boundaries are projected through existing visual caret stops.
    // Never divide advances by UTF-16 length; RTL segments can run right to left.
    const text = fragment.text.slice(range.from - fragment.range.from, range.to - fragment.range.from);
    for (const match of text.matchAll(/\S+/gu)) {
      const part = { from: range.from + match.index, to: range.from + match.index + match[0].length };
      const segment = resolveFragmentSegment(fragment, part);
      appendNativeUnderline(commands, `${id}:word-${match.index}`, { ...fragment,
        underline: { ...fragment.underline, style: "single" } }, part, segment.localX, segment.width, color);
    }
    return;
  }
  // Geometry is shared with other document renderers; CSS pixels keep a one-pixel minimum line.
  const geometry = resolveTextUnderlineGeometry(style, parseQuireFontPixelSize(fragment.font) ?? 16, 1)!;
  const weight = geometry.width, dash = geometry.dash, wave = geometry.wave;
  const x = fragment.rect.x + localX;
  const y = fragment.baseline + geometry.offset;
  const strokeStyle = fragment.underline?.color ?? color;
  for (let index = 0; index < geometry.lines; index++) {
    const lineY = y + index * geometry.gap;
    const identity = `${id}:underline-${index}`;
    if (!wave) {
      commands.push({ id: identity, kind: "line", layer: "content", range,
        from: { x, y: lineY }, to: { x: x + width, y: lineY }, strokeStyle, lineWidth: weight,
        ...(dash ? { lineDash: dash } : {}) });
      continue;
    }
    commands.push(createWavyTextDecorationCommand(identity, range, x, x + width, lineY,
      { kind: "underline", color: strokeStyle, width: weight }, wave.amplitude, wave.step, weight / 2));
  }
}

import type { QuireMarkCanvasStyle } from "@quirekit/core";
import { readPaintColor, type PaintFill, type PaintFillKind, type PaintOutline, type PaintShadow } from "@quirekit/editor-ui/paint-settings";
import { readTextEffect, type TextEffectFill, type TextEffectOutline } from "@quirekit/extension-text-style";
import type { ClassicSelectedTextSegment } from "../../../typography/effective-format/types";
import { equalAttributeValue } from "../equal";

/** Color of text that has none of its own. */
const automaticColor = "#000000";
/** Focus of a gradient that starts in the middle. */
const middle = { left: 0.5, top: 0.5, right: 0.5, bottom: 0.5 } as const;

/** Fills text can have. */
export const wordArtFillKinds: readonly PaintFillKind[] = ["none", "solid", "gradient"];

/** Paint of the selected text; a part is undefined when it differs within the selection. */
export interface WordArtPaint {
  /** Glyph fill. */
  readonly fill: PaintFill | undefined;
  /** Glyph outline; null for none. */
  readonly outline: PaintOutline | null | undefined;
  /** Shadow; null for none. */
  readonly shadow: PaintShadow | null | undefined;
}

/**
 * Reads the paint of the selected text part by part.
 *
 * @param segments - Selected runs, or the one at the caret.
 * @param styles - Style deltas of each run, from inherited to direct.
 * @returns Paint the runs share.
 */
export function projectWordArt(segments: readonly ClassicSelectedTextSegment[], styles: readonly (readonly QuireMarkCanvasStyle[])[]): WordArtPaint {
  const paints = segments.map((segment, index): WordArtPaint => {
    const effect = readTextEffect(segment.marks.find(mark => mark.type.name === "textStyle")?.attrs.textEffect);
    const color = readPaintColor(styles[index]?.flatMap(style => style.color ?? []).at(-1) ?? "") ?? automaticColor;
    return { fill: readFill(effect?.fill, color), outline: readOutline(effect?.outline), shadow: effect?.shadow ?? null };
  });
  /** @param part - Part of the paint. @returns The value every run has, or undefined. */
  function shared<Part extends keyof WordArtPaint>(part: Part): WordArtPaint[Part] | undefined {
    return paints.every(paint => equalAttributeValue(paint[part], paints[0]![part])) ? paints[0]?.[part] : undefined;
  }
  return { fill: shared("fill"), outline: shared("outline"), shadow: shared("shadow") };
}

/** @param fill - Fill of the text effect. @param color - Text color. @returns What the glyphs are filled with. */
function readFill(fill: TextEffectFill | undefined, color: string): PaintFill {
  if (fill === undefined) return { kind: "solid", color, opacity: 1 };
  if (fill.type === "none") return { kind: "none" };
  if (fill.type === "solid") return { kind: "solid", color: fill.color, opacity: fill.opacity };
  const { path, angle, scaled, stops, focus = middle } = fill;
  return { kind: "gradient", gradient: { type: path, angle, scaled, stops, focus, rotateWithShape: true } };
}

/** @param outline - Outline of the text effect. @returns The line, or null for none. */
function readOutline(outline: TextEffectOutline | undefined): PaintOutline | null {
  return !outline || outline.color === null ? null : { color: outline.color, opacity: outline.opacity, width: outline.width, dash: outline.dash ?? "solid" };
}

/** @param fill - Chosen fill. @returns It as a text effect keeps it, or null for a pattern, which text cannot have. */
export function writeWordArtFill(fill: PaintFill): TextEffectFill | null {
  if (fill.kind === "pattern") return null;
  if (fill.kind === "none") return { type: "none" };
  if (fill.kind === "solid") return { type: "solid", color: fill.color, opacity: fill.opacity };
  const { type, angle, scaled, focus, stops } = fill.gradient;
  const centered = type === "linear" || equalAttributeValue(focus, middle);
  return { type: "gradient", path: type, angle, scaled, ...(centered ? {} : { focus }), stops };
}

/** @param outline - Chosen outline; null for none. @returns It as a text effect keeps it. */
export function writeWordArtOutline(outline: PaintOutline | null): TextEffectOutline | null {
  if (outline === null) return null;
  const { color, opacity, width, dash } = outline;
  return { width, color, opacity, ...(dash === "solid" ? {} : { dash }) };
}

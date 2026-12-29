import { resolveDrawingDash, resolveDrawingGradient } from "@quirekit/drawing-geometry";
import type { QuireDisplayCommand, QuireGradientPaint, QuireRect, QuireTextPaintCommand } from "@quirekit/renderer";
import type { QuireTextEffectFill, QuireTextFragment, QuireTextPaintEffect } from "../types";

/** Step between relief copies: 0.96pt in CSS pixels, independent of the font size. */
const reliefStep = 0.96 * 96 / 72;

/** Outline stroke width: one device pixel at the common 2x density, close to a hairline. */
const outlineWidth = 0.5;

/** Focus in the middle of a box. */
const centerFocus = { left: 0.5, top: 0.5, right: 0.5, bottom: 0.5 };

/** Share of a run's box its glyphs and their outline may reach past it. */
const inkReach = 0.5;

/**
 * Appends one text command plus its paint-only legacy Word effect passes.
 *
 * The input command already owns authoritative layout, shaping, source range,
 * and caret geometry. This compiler only translates paint origins/bounds or
 * switches the final face to an outline; it never measures text again. The
 * passes follow Word's own drawing: a light grey shadow down-right by a 24th
 * of the font size; for imprint a black copy two steps down-right, a grey copy
 * in place and the text one step down-right; for emboss the grey copy in place,
 * a black copy two steps up-left and the text one step up-left; an outline is
 * a white face with a hairline in the text color.
 *
 * @param commands - Mutable display command sink.
 * @param command - Canonical readable text command.
 * @param fragment - Measured fragment carrying canonical glyph effects.
 * @param gradientBox - Box a gradient spreads over; the command's own by default.
 */
export function appendLegacyGlyphEffectCommands(
  commands: QuireDisplayCommand[],
  command: QuireTextPaintCommand,
  fragment: QuireTextFragment,
  gradientBox: QuireRect = command.rect
): void {
  const effects = fragment.glyphEffects ?? [];
  if (effects.includes("shadow")) {
    const offset = resolveCommandFontSize(command.font, fragment) / 24;
    commands.push(createOffsetFillCommand(command, "shadow", offset, "#c0c0c0"));
  }
  const relief = effects.includes("imprint") ? reliefStep : effects.includes("emboss") ? -reliefStep : 0;
  if (relief !== 0) {
    const black = createOffsetFillCommand(command, "relief-dark", relief * 2, "#000000");
    const grey = createOffsetFillCommand(command, "relief-light", 0, "#999999");
    commands.push(...(relief > 0 ? [black, grey] : [grey, black]));
  }
  const face = relief === 0 ? command : translate(command, relief);
  commands.push(applyTextEffect(effects.includes("outline")
    ? { ...face, paintMode: "fill-stroke", fillStyle: "#ffffff", strokeStyle: command.fillStyle, lineWidth: outlineWidth }
    : face, fragment.textEffect, gradientBox));
}

/**
 * Applies a text effect to the face command: a gradient or no fill, an outline
 * drawn over the fill, and one shadow cast by both.
 *
 * @param command - Face command.
 * @param effect - Fragment text effect.
 * @param gradientBox - Box a gradient spreads over.
 * @returns Painted face command.
 */
function applyTextEffect(command: QuireTextPaintCommand, effect: QuireTextPaintEffect | undefined, gradientBox: QuireRect): QuireTextPaintCommand {
  if (effect === undefined) return command;
  const { fill, outline, shadow } = effect;
  const dash = outline && resolveDrawingDash(outline.dash, outline.width);
  const gradient = fill?.kind === "gradient" && fill.stops.length > 0 ? fill : undefined;
  const direction = (shadow?.direction ?? 0) * Math.PI / 180;
  return {
    ...command,
    ...(gradient === undefined ? {} : { fillStyle: gradient.stops[0]!.color, fillGradient: resolveTextGradient(gradient, gradientBox) }),
    ...(fill?.kind === "none" ? { fillStyle: "transparent", paintMode: outline === undefined ? "fill" : "stroke" } : {}),
    ...(outline === undefined ? {} : { strokeStyle: outline.color, lineWidth: outline.width, ...(dash === undefined ? {} : { lineDash: dash }), ...(fill?.kind === "none" ? {} : { paintMode: "fill-stroke" }) }),
    ...(shadow === undefined ? {} : { shadow: { color: shadow.color, blur: shadow.blur,
      offsetX: shadow.distance * Math.cos(direction), offsetY: shadow.distance * Math.sin(direction) } })
  } as QuireTextPaintCommand;
}

/**
 * Places a gradient in a box. Glyphs have no outline of their own to follow, so one that follows a shape
 * spreads in rectangles.
 *
 * @param fill - Gradient fill.
 * @param rect - Box it spreads over.
 * @returns Gradient in paint coordinates.
 */
function resolveTextGradient(fill: Extract<QuireTextEffectFill, { kind: "gradient" }>, rect: QuireRect): QuireGradientPaint {
  const { shape, angle, scaled = false, focus = centerFocus } = fill;
  return { ...resolveDrawingGradient({ type: shape === "shape" ? "rect" : shape, angle, scaled, focus, rotateWithShape: true, stops: [] }, 1, { rect, reach: inkReach }),
    stops: fill.stops.map(stop => ({ offset: stop.position, color: stop.color })) };
}

/**
 * Creates one translated decoration pass without changing source or shaped glyphs.
 *
 * @param command - Canonical text command to clone.
 * @param suffix - Stable effect-pass id suffix.
 * @param offset - Paint translation along both axes.
 * @param fillStyle - Fill used by the pass.
 * @returns Translated text command.
 */
function createOffsetFillCommand(
  command: QuireTextPaintCommand,
  suffix: string,
  offset: number,
  fillStyle: string
): QuireTextPaintCommand {
  return {
    ...translate(command, offset),
    id: `${command.id}:effect:${suffix}`,
    geometryRole: "decoration",
    fillStyle,
    paintMode: "fill"
  };
}

/**
 * Moves a text command's paint origin and bounds diagonally.
 *
 * @param command - Text command to move.
 * @param offset - Translation along both axes.
 * @returns Moved command.
 */
function translate<T extends QuireTextPaintCommand>(command: T, offset: number): T {
  return {
    ...command,
    rect: { ...command.rect, x: command.rect.x + offset, y: command.rect.y + offset },
    origin: { x: command.origin.x + offset, y: command.origin.y + offset }
  };
}

/**
 * Resolves the CSS pixel font size used for the shadow offset.
 *
 * @param font - CSS font shorthand carried by the text command.
 * @param fragment - Fragment supplying a metric fallback.
 * @returns Positive CSS pixel font size.
 */
function resolveCommandFontSize(font: string, fragment: QuireTextFragment): number {
  const match = /(?:^|\s)(\d+(?:\.\d+)?)px(?:\s|\/|$)/u.exec(font);
  const parsed = match?.[1] === undefined ? Number.NaN : Number.parseFloat(match[1]);
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }
  return Math.max(
    1,
    (fragment.runAscent ?? fragment.rect.height * 0.8)
      + (fragment.runDescent ?? fragment.rect.height * 0.2)
  );
}

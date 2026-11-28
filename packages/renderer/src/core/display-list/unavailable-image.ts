import type { QuireDisplayCommand, QuireDisplayCommandBase, QuirePathSegment, QuirePoint } from "@quirekit/render-contract";
import type { QuireRect } from "../geometry";
import { createQuireRoundedRectPathSegments } from "./rounded-rect";

/** Inputs for the shared unavailable-image placeholder. */
export interface QuireUnavailableImageOptions extends Omit<QuireDisplayCommandBase, "id"> {
  /** Prefix for the generated command ids. */
  readonly id: string;
  /** Image box in display-list coordinates. */
  readonly rect: QuireRect;
  /** Short fixed caption drawn under the icon when it fits. */
  readonly label?: string | undefined;
}

const cardFill = "#F4F5F7";
const cardStroke = "#D6DAE0";
const iconStroke = "#9AA2AE";
const labelColor = "#6B7280";
const labelSize = 13;
const labelLineHeight = 18;
const labelGap = 8;
const minIconSide = 20;

/**
 * Paints the placeholder shown where an image's content cannot be displayed:
 * a neutral card with a struck-through picture icon and an optional caption.
 * @param options - Box, id prefix, optional caption and shared command fields.
 * @returns Commands in paint order, all within `options.rect`.
 */
export function createQuireUnavailableImageCommands(options: QuireUnavailableImageOptions): QuireDisplayCommand[] {
  const { id, rect, label, ...shared } = options;
  if (!(rect.width > 0 && rect.height > 0)) return [];
  const inset = { x: rect.x + 0.5, y: rect.y + 0.5, width: Math.max(0, rect.width - 1), height: Math.max(0, rect.height - 1) };
  const commands: QuireDisplayCommand[] = [{
    ...shared, id: `${id}:card`, kind: "path", rect,
    segments: createQuireRoundedRectPathSegments(inset, 4), fillStyle: cardFill, strokeStyle: cardStroke, lineWidth: 1
  }];
  const shortSide = Math.min(rect.width, rect.height);
  if (shortSide < minIconSide) return commands;

  // Icon and caption form one vertically centered group; the caption is
  // dropped first when the box cannot hold both with a margin.
  const side = Math.min(36, Math.max(14, shortSide * 0.3));
  const labelWidth = label ? estimateLabelWidth(label) : 0;
  const withLabel = label !== undefined && label !== ""
    && rect.width >= labelWidth + 16 && rect.height >= side + labelGap + labelLineHeight + 16;
  const groupHeight = side + (withLabel ? labelGap + labelLineHeight : 0);
  const top = rect.y + (rect.height - groupHeight) / 2;
  const iconBox = { x: rect.x + (rect.width - side) / 2, y: top, width: side, height: side };
  commands.push(...createIconCommands(id, iconBox, shared));
  if (withLabel) {
    const labelTop = top + side + labelGap;
    const x = rect.x + (rect.width - labelWidth) / 2;
    commands.push({
      ...shared, id: `${id}:label`, kind: "text", text: label!,
      rect: { x, y: labelTop, width: labelWidth, height: labelLineHeight },
      origin: { x, y: labelTop + 13 }, font: `${labelSize}px sans-serif`, fillStyle: labelColor
    });
  }
  return commands;
}

/**
 * Draws a picture frame with a ridge, struck through by a slash.
 * Geometry is authored on a 24-unit grid and scaled into `box`.
 * @param id - Command id prefix.
 * @param box - Square icon box.
 * @param shared - Range, layer and opacity copied onto every command.
 * @returns Icon commands in paint order.
 */
function createIconCommands(id: string, box: QuireRect, shared: Omit<QuireDisplayCommandBase, "id">): QuireDisplayCommand[] {
  const unit = box.width / 24;
  /** @param x - Grid x. @param y - Grid y. @returns Display-list point. */
  const at = (x: number, y: number): QuirePoint => ({ x: box.x + x * unit, y: box.y + y * unit });
  const lineWidth = Math.max(1, 1.6 * unit);
  const stroke = { strokeStyle: iconStroke, lineWidth, lineCap: "round" as const, lineJoin: "round" as const };
  const frame = createQuireRoundedRectPathSegments({ x: box.x + 3 * unit, y: box.y + 3 * unit, width: 18 * unit, height: 18 * unit }, 2 * unit);
  const ridge: QuirePathSegment[] = [
    { kind: "move-to", point: at(21, 15) }, { kind: "line-to", point: at(16, 10) }, { kind: "line-to", point: at(5, 21) }
  ];
  const slash: QuirePathSegment[] = [{ kind: "move-to", point: at(2, 2) }, { kind: "line-to", point: at(22, 22) }];
  return [
    { ...shared, id: `${id}:frame`, kind: "path", rect: box, segments: frame, ...stroke },
    { ...shared, id: `${id}:ridge`, kind: "path", rect: box, segments: ridge, ...stroke },
    // The halo separates the slash from the frame lines it crosses.
    { ...shared, id: `${id}:slash-halo`, kind: "path", rect: box, segments: slash, ...stroke, strokeStyle: cardFill, lineWidth: lineWidth * 3 },
    { ...shared, id: `${id}:slash`, kind: "path", rect: box, segments: slash, ...stroke }
  ];
}

/** @param text - Short caption. @returns Approximate width at the caption size: full-width characters take the font size. */
function estimateLabelWidth(text: string): number {
  let width = 0;
  for (const character of text) width += /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/u.test(character) ? labelSize : labelSize * 0.55;
  return width;
}

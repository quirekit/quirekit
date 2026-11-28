import type { SealArtwork, SealDesign, SealGlyph, SealPrimitive } from "../types";
import { ellipsePerimeter, placeOnArc } from "./arc";
import { layoutSquare } from "./square";
import { fitScale, fontFor, horizontalLine, latinDigitAdvance, latinDigitHeight, sealDefaultStroke, starPoints } from "./text";

/** Seal code digit size and spacing of DB4403/T 383.6 6.2, in millimetres. */
export const sealCodeMetrics = Object.freeze({ height: 1.5, width: 1.2, pitch: 2, inset: 0.6 });

/** Angle the arc text spans by default, in degrees: round seals and oval seals. */
const defaultSpan = { circle: 260, ellipse: 220 } as const;

/**
 * Lays out a seal design in millimetres. The phases run outside in: the border, the arc text inside it, the code along
 * the lower edge, then the centre star or text and the lines below it, so each phase knows the space the previous left.
 * @param design - Seal description.
 * @returns Primitives in paint order.
 */
export function layoutSeal(design: SealDesign): SealArtwork {
  if (!(design.width > 0 && design.height > 0)) throw new RangeError("印章尺寸必须大于零。");
  if (design.shape === "square") return layoutSquare(design);
  const width = design.width, height = design.shape === "circle" ? design.width : design.height;
  const cx = width / 2, cy = height / 2, border = design.border;
  const primitives: SealPrimitive[] = [{ kind: "ellipse", cx, cy, rx: (width - border) / 2, ry: (height - border) / 2, width: border }];
  // Inner radii: the edge of the free area inside the border.
  const innerX = width / 2 - border, innerY = height / 2 - border;

  // Lines below the centre come first: the arc text must end above the first of them.
  const centre = design.centre, lines = (design.lines ?? []).map((line, index) => {
    const size = line.size ?? 0.12 * height, offset = line.offset ?? (centre ? 0.55 : 0.4) + index * 0.25;
    return { line, size, y: offset * innerY, room: 2 * innerX * Math.sqrt(Math.max(0, 1 - offset * offset)) * 0.9 };
  });

  // Arc text: centre line one gap and half a character inside the border, characters spread over the span.
  const name = design.name, characters = [...name.text.trim()];
  const size = name.size ?? 0.17 * (width + height) / 2, gap = name.gap ?? 0.6;
  if (characters.length) {
    const rx = innerX - gap - size / 2, ry = innerY - gap - size / 2;
    let degrees = name.span ?? defaultSpan[design.shape];
    const first = lines[0];
    if (first && name.span === undefined) {
      // The lowest characters keep half a character and a clearance above the line's top.
      const limit = first.y - first.size / 2 - 0.55 * size - 0.4;
      degrees = Math.min(degrees, 2 * Math.acos(Math.max(-1, Math.min(1, -limit / ry))) * 180 / Math.PI);
    }
    const span = degrees / 360 * ellipsePerimeter(rx, ry), step = characters.length > 1 ? span / (characters.length - 1) : 0;
    // Characters narrower than the step keep their wanted scale; wider ones are narrowed to the step.
    const scaleX = characters.length > 1 ? Math.min(name.scaleX ?? 0.8, step * 0.92 / size) : name.scaleX ?? 0.8;
    placeOnArc(rx, ry, characters.length, step, "top").forEach((point, index) => primitives.push(glyph(characters[index]!,
      cx + point.x, cy + point.y, point.rotate, size, scaleX, design)));
  }

  // Code: digits of the given height and width, centred on the lower edge, the given inset inside the border.
  if (design.code) {
    const digits = [...design.code], codeSize = sealCodeMetrics.height / latinDigitHeight;
    const scaleX = sealCodeMetrics.width / (latinDigitAdvance * codeSize), inset = sealCodeMetrics.inset + sealCodeMetrics.height / 2;
    placeOnArc(innerX - inset, innerY - inset, digits.length, sealCodeMetrics.pitch, "bottom").forEach((point, index) =>
      primitives.push(glyph(digits[index]!, cx + point.x, cy + point.y, point.rotate, codeSize, scaleX, design)));
  }

  // Centre and lines: the star or centre text on the centre, lines below it across the free width.
  if (centre?.kind === "star") primitives.push({ kind: "polygon", points: starPoints(cx, cy, centre.diameter) });
  if (centre?.kind === "text") {
    // The centre line stays inside the arc text, whose ends come down to the centre on oval seals.
    const textSize = centre.size ?? 0.1 * height, room = 2 * (characters.length ? innerX - gap - size * 1.1 : innerX * 0.8);
    primitives.push(...horizontalLine(centre.text, cx, cy, textSize, fitScale(centre.text, textSize, centre.scaleX ?? 0.85, room), design));
  }
  for (const { line, size: lineSize, y, room } of lines)
    primitives.push(...horizontalLine(line.text, cx, cy + y, lineSize, fitScale(line.text, lineSize, line.scaleX ?? 0.8, room), design));
  return Object.freeze({ width, height, color: design.color, primitives: Object.freeze(primitives) });
}

/**
 * @param text - Character. @param x - Centre x. @param y - Centre y. @param rotate - Degrees. @param size - Font size.
 * @param scaleX - Horizontal scale. @param design - Design, for its fonts. @returns A glyph primitive.
 */
function glyph(text: string, x: number, y: number, rotate: number, size: number, scaleX: number, design: SealDesign): SealGlyph {
  return { kind: "glyph", text, x, y, rotate, size, scaleX, font: fontFor(text, design.fonts), stroke: design.stroke ?? sealDefaultStroke };
}

import { addSlideLine, addSlideShape } from "../fn/shape-authoring.ts";
import { setShapeAlignment, setShapeTextFormat } from "../fn/shape-text.ts";
import { setShapeFill, setShapeNoFill, setShapeStrokeArrow, setShapeStrokeDash, setShapeNoStroke } from "../fn/shape-fill-stroke.ts";
import { emu } from "../units.ts";
import type { Color } from "../../internal/drawingml/color.ts";
import { invalid } from "./validation.ts";
import { position } from "./position.ts";
import type { Box, DrawStep } from "./types.ts";

/** @param steps - Ordered native drawing operations. @param box - Pixel bounds. @param name - Stable selection name.
 * @param text - Editable label. @param fill - Optional background. @param color - Text color.
 * @param size - Maximum type size in points. @param bold - Emphasize the label.
 * */
export function label(steps: DrawStep[], box: Box, name: string, text: string,
  fill?: Color, color: Color = "#203858", size = 14, bold = false) {
  const units = Array.from(text).reduce((n, c) => n + (c.codePointAt(0)! > 255 ? 1 : 0.6), 0);
  const fit = Math.floor(Math.min(size, (box.width - 20) * 0.74 / Math.max(1, units), (box.height - 8) * 0.52));
  if (text && fit < 8) invalid("Shorten the Mermaid label or increase the diagram bounds.");
  steps.push(slide => {
    const shape = addSlideShape(slide, { ...position(box), preset: "rect", name, text, textAnchor: "ctr" });
    if (fill) setShapeFill(shape, fill);
    else setShapeNoFill(shape);
    setShapeNoStroke(shape);
    if (text) {
      setShapeTextFormat(shape, { color, size: fit, bold });
      setShapeAlignment(shape, "center");
    }
  });
}

/** @param steps - Ordered native drawing operations. @param name - Selection label. @param start - Start point in pixels.
 * @param end - Endpoint in pixels. @param color - Stroke color. @param dashed - Use a dashed stroke.
 * @param arrow - Use an arrowhead at the destination. */
export function line(steps: DrawStep[], name: string, start: [number, number], end: [number, number], color: Color, dashed = false, arrow = false) {
  /** @param x - Horizontal position. @param y - Vertical position. @returns A free DrawingML endpoint. */
  const pointAt = (x: number, y: number) => ({ x: emu(Math.round(x * 9525)), y: emu(Math.round(y * 9525)) });
  steps.push(slide => {
    const shape = addSlideLine(slide, {
      name, from: pointAt(...start), to: pointAt(...end), color, widthEmu: 15240
    });
    if (dashed) setShapeStrokeDash(shape, "dash");
    if (arrow) setShapeStrokeArrow(shape, "tail", { type: "triangle" });
  });
}

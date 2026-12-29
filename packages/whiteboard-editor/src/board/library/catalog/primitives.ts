import { createItem, layoutText, stroke } from "../../model/objects";
import type { Item } from "../../model/types";
export const ink = "#243655",
  gold = "#ffda63",
  rose = "#ff806b",
  blue = "#90c8ff",
  mint = "#8ce2bf",
  lilac = "#c2b2ff",
  paper = "#fffef6";

/** @param x - Left. @param y - Top. @param width - Width. @param height - Height. @param fill - Body. @param edge - Border. @returns Rounded rectangle. */
export function rect(x: number, y: number, width: number, height: number, fill: string, edge = ink): Item {
  return { ...createItem("rectangle", { x, y }), width, height, strokeWidth: 3, backgroundColor: fill, strokeColor: edge };
}
/** @param x - Center x. @param y - Center y. @param radius - Radius. @param fill - Fill. @param edge - Border. @returns Circular shape. */
export function dot(x: number, y: number, radius: number, fill: string, edge = ink): Item {
  return { ...rect(x - radius, y - radius, radius * 2, radius * 2, fill, edge), type: "ellipse" };
}
/** @param points - Alternating absolute x and y values. @param fill - Polygon color. @param color - Path color. @param size - Stroke size. @returns Editable polygon or line. */
export function path(points: number[], fill = "transparent", color = ink, size = 4): Item {
  const vertices = Array.from({ length: points.length / 2 }, (_, i) => ({ x: points[2 * i]!, y: points[2 * i + 1]! }));
  if (fill !== "transparent") vertices.push(vertices[0]!);
  return stroke({ ...createItem("line", vertices[0]!), backgroundColor: fill, strokeColor: color, strokeWidth: size, roundness: null }, vertices);
}
/** @param text - Visible caption. @param x - Horizontal center. @param y - Vertical center. @param size - Font size. @param color - Ink. @returns A standalone, editable text object. */
export function caption(text: string, x: number, y: number, size = 24, color = ink): Item {
  const label = layoutText({ ...createItem("text", { x, y }), originalText: text, fontSize: size, strokeColor: color, textAlign: "center" });
  return { ...label, x: x - label.width / 2, y: y - label.height / 2 };
}
/** @param x - Center x. @param y - Center y. @param radius - Outer radius. @param count - Star points. @param color - Body fill. @returns Radial badge. */
export function star(x: number, y: number, radius: number, count = 5, color = gold): Item {
  return path(
    Array.from({ length: count * 2 }, (_, i) => {
      const a = (Math.PI * i) / count,
        r = radius * (i % 2 ? (count > 6 ? 0.78 : 0.48) : 1);
      return [x + Math.sin(a) * r, y - Math.cos(a) * r];
    }).flat(),
    color
  );
}

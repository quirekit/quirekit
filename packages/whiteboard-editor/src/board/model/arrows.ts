import { whiteboardRecord } from "@quirekit/whiteboard";
import type { ArrowStyle, Item, Point } from "./types";

// Local control polygons share their origin with the tail. The last pair is the actual tip.
const knots: Record<ArrowStyle, [number, number][]> = {
  corner:[[0,0],[75,0],[75,-45],[150,-45]],
  straight: [
    [0, 0],
    [150, 0]
  ],
  arc: [
    [0, 0],
    [36, -32],
    [102, -36],
    [150, 0]
  ],
  loop: [
    [0, 0],
    [19, -19],
    [65, -26],
    [95, -9],
    [104, 12],
    [98, 30],
    [83, 30],
    [73, 15],
    [90, 2],
    [113, 10],
    [139, 45]
  ],
  swoop: [
    [0, 0],
    [-25, -1],
    [-76, 20],
    [-83, 50],
    [-51, 68],
    [-22, 67],
    [-10, 57],
    [-26, 47],
    [-54, 60],
    [-76, 91],
    [-73, 108]
  ]
};

/** @param line - New arrow. @param style - Chosen path. @returns Native rounding and an optional binding hint for generated curves. */
export function styleArrow(line: Item, style: ArrowStyle): Item {
  if (style==="corner")return {...line,elbowed:true,roundness:null};
  if (style === "straight") return line;
  return { ...line, roundness: { type: 2 }, customData: { ...(whiteboardRecord(line.customData) ? line.customData : {}), quirekitArrowStyle: style } };
}

/** @param line - Authored or imported path. @returns Template only when explicitly tagged, preserving hand-adjusted legacy paths. */
export function arrowStyle(line: Item): ArrowStyle | undefined {
  const style = whiteboardRecord(line.customData) && line.customData.quirekitArrowStyle;
  if ((line.type === "arrow" || line.type === "line") && (style === "loop" || style === "swoop" || style === "arc")) return style;
}

/** @param style - Curve family. @param start - Scene tail. @param end - Scene tip or original direction for the gallery. @returns Unrotated absolute knots for the native path. */
export function arrowPoints(style: ArrowStyle, start: Point, end?: Point): Point[] {
  const points = knots[style];
  if (!end) return points.map(([x, y]) => ({ x: start.x + x, y: start.y + y }));
  // Project the template chord onto the requested chord with one rotation and uniform scale.
  // Dividing only by the fixed reference length keeps vertical and collapsed gestures finite.
  const [u, v] = points.at(-1)!;
  const dx = end.x - start.x,
    dy = end.y - start.y;
  const length2 = u * u + v * v;
  const a = (u * dx + v * dy) / length2,
    b = (u * dy - v * dx) / length2;
  return [start, ...points.slice(1, -1).map(([x, y]) => ({ x: start.x + a * x - b * y, y: start.y + b * x + a * y })), end];
}

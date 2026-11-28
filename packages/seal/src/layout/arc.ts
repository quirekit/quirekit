/** A point on an ellipse and the direction of travel there. */
export interface ArcPlacement {
  /** X from the ellipse centre, in millimetres. */
  readonly x: number;
  /** Y from the ellipse centre, downwards, in millimetres. */
  readonly y: number;
  /** Clockwise angle of the tangent in degrees, so 0 means travelling right. */
  readonly tangent: number;
}

/** Samples per turn when measuring an ellipse by arc length. */
const samples = 1440;

/**
 * Measures an ellipse by arc length from its top or bottom point, travelling clockwise on screen.
 * @param rx - Horizontal radius. @param ry - Vertical radius. @param from - Starting point.
 * @returns Parameter angles and cumulative lengths for one full turn.
 */
function measure(rx: number, ry: number, from: "top" | "bottom"): { readonly angles: Float64Array; readonly lengths: Float64Array } {
  const start = from === "top" ? -Math.PI / 2 : Math.PI / 2;
  const angles = new Float64Array(samples + 1), lengths = new Float64Array(samples + 1);
  let previousX = rx * Math.cos(start), previousY = ry * Math.sin(start);
  for (let index = 0; index <= samples; index++) {
    const angle = start + index / samples * 2 * Math.PI, x = rx * Math.cos(angle), y = ry * Math.sin(angle);
    angles[index] = angle;
    lengths[index] = index ? lengths[index - 1]! + Math.hypot(x - previousX, y - previousY) : 0;
    previousX = x; previousY = y;
  }
  return { angles, lengths };
}

/**
 * Finds the point at a signed arc length from the start, clockwise when positive.
 * @param rx - Horizontal radius. @param ry - Vertical radius. @param table - Measurement. @param distance - Arc length.
 * @returns The placement there.
 */
function at(rx: number, ry: number, table: ReturnType<typeof measure>, distance: number): ArcPlacement {
  const total = table.lengths[samples]!, wanted = ((distance % total) + total) % total;
  let low = 0, high = samples;
  while (high - low > 1) { const middle = (low + high) >> 1; if (table.lengths[middle]! <= wanted) low = middle; else high = middle; }
  const span = table.lengths[high]! - table.lengths[low]!, share = span ? (wanted - table.lengths[low]!) / span : 0;
  const angle = table.angles[low]! + share * (table.angles[high]! - table.angles[low]!);
  return { x: rx * Math.cos(angle), y: ry * Math.sin(angle), tangent: Math.atan2(ry * Math.cos(angle), -rx * Math.sin(angle)) * 180 / Math.PI };
}

/**
 * @param rx - Horizontal radius. @param ry - Vertical radius. @returns Perimeter of the ellipse in millimetres.
 */
export function ellipsePerimeter(rx: number, ry: number): number {
  return measure(rx, ry, "top").lengths[samples]!;
}

/**
 * Places characters evenly by arc length, centred on the top or bottom of an ellipse and reading left to right.
 * On the top the characters stand outwards; on the bottom they stand towards the centre, so both read upright.
 * @param rx - Horizontal radius of the text's centre line. @param ry - Vertical radius of the text's centre line.
 * @param count - Number of characters. @param step - Arc length between character centres.
 * @param side - Top or bottom of the ellipse.
 * @returns One placement per character with the glyph's clockwise rotation in degrees.
 */
export function placeOnArc(rx: number, ry: number, count: number, step: number, side: "top" | "bottom"): readonly (ArcPlacement & { readonly rotate: number })[] {
  const table = measure(rx, ry, side);
  return Array.from({ length: count }, (_, index) => {
    // Clockwise from the top runs left to right; from the bottom it runs right to left, so the order flips there.
    const offset = (index - (count - 1) / 2) * step, point = at(rx, ry, table, side === "top" ? offset : -offset);
    return { ...point, rotate: side === "top" ? point.tangent : point.tangent + 180 };
  });
}

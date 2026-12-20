import type { MotionPathGeometry } from './types.ts';

/** @param message - Why a path cannot be authored. @returns Never. */
function invalid(message: string): never {
  throw new RangeError(message);
}

/** @param input - Layout-relative motion commands in fractions of the slide.
 * @returns Final normalized displacement for paths with an absolute origin and bounded coordinates. */
export function motionPathEndpoint(input: string) {
  if (input.length > 8192) return;
  const tokens = input.trim().split(/\s+/u);
  if (
    tokens.length > 1024 ||
    tokens.shift() !== "M" ||
    tokens.shift() !== "0" ||
    tokens.shift() !== "0" ||
    tokens.pop() !== "E"
  )
    return;
  const closed = tokens.at(-1) === "Z";
  if (closed) tokens.pop();
  let end;
  while (tokens.length) {
    const action = tokens.shift(),
      count = action === "L" ? 2 : action === "C" ? 6 : 0;
    if (!count || tokens.length < count) return;
    const numbers = tokens.splice(0, count);
    if (numbers.some((n) => !/^-?(?:\d+(?:\.\d+)?|\.\d+)$/u.test(n) || Math.abs(Number(n)) > 10)) return;
    end = { x: Number(numbers[count - 2]), y: Number(numbers[count - 1]) };
  }
  return end && closed ? { x: 0, y: 0 } : end;
}

/** @param params - Validated path name or bounded path commands.
 * @returns Editable OOXML using the slide's width and height as the coordinate units. */
export function motionPathGeometry(params: MotionPathGeometry): string {
  const { path, distance = 0.25, direction = "right" } = params;
  if (path.startsWith("M")) {
    if (params.distance !== undefined || params.direction !== undefined || !motionPathEndpoint(path))
      invalid('Use "M 0 0 L 0.25 0 E" or absolute C curves, with no preset options.');
    return path.trim().split(/\s+/u).join(" ");
  }
  const transform = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] } as const;
  if (!Object.hasOwn(transform, direction) || !(distance >= 0.0001 && distance <= 10))
    invalid("Choose a valid direction and distance between 0.0001 and 10.");
  const [a, b] = transform[direction];
  /** @param x - Forward distance. @param y - Orthogonal offset. @returns Rotated, scaled and rounded coordinate pair. */
  function point(x: number, y: number) {
    return [a * x - b * y, b * x + a * y].map((v) => (v * distance).toFixed(7).replace(/\.?0+$/u, "").replace(/^-0$/u, "0")).join(" ");
  }
  const start = "M 0 0 ";
  if (path === "line") return start + "L " + point(1, 0) + " E";
  if (path === "arc") return start + "C " + point(0.25, -0.5) + " " + point(0.75, -0.5) + " " + point(1, 0) + " E";
  if (path === "circle") {
    const k = 0.276142375;
    const points = [
      [0, 0.5],
      [0.5, 0],
      [1, 0.5],
      [0.5, 1]
    ];
    const segments = points.map((p, i) => {
      const next = points[(i + 1) % 4]!,
        dx = p[0]! - 0.5,
        dy = p[1]! - 0.5;
      return (
        "C " +
        point(p[0]! - 2 * k * dy, p[1]! + 2 * k * dx - 0.5) +
        " " +
        point(next[0]! + 2 * k * (next[1]! - 0.5), next[1]! - 2 * k * (next[0]! - 0.5) - 0.5) +
        " " +
        point(next[0]!, next[1]! - 0.5)
      );
    });
    return start + segments.join(" ") + " Z E";
  }
  const vertices =
    path === "diamond"
      ? [
          [0.5, -0.5],
          [1, 0],
          [0.5, 0.5]
        ]
      : path === "square"
        ? [
            [1, 0],
            [1, 1],
            [0, 1]
          ]
        : path === "triangle"
          ? [
              [0.5, -0.8660254],
              [1, 0]
            ]
          : undefined;
  if (!vertices) invalid("Use line, arc, circle, triangle, square, diamond or an absolute motion path.");
  return start + vertices.map(([x, y]) => "L " + point(x!, y!)).join(" ") + " Z E";
}

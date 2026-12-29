import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { expect, it } from "vitest";
import { arrowPoints, styleArrow } from "./arrows";
import { marqueeHit } from "../input/marquee";
import { bendLine, knots } from "./connector";
import { hit, path } from "./geometry";
import { connect, createItem, stroke, transform } from "./objects";
import { updateScene, validated } from "./scene";

it("rotates the loop with the chord, including reversed, vertical and collapsed arrows", () => {
  const start = { x: 30, y: -80 };
  for (const end of [{ x: 30, y: 200 }, { x: -140, y: 25 }, start]) {
    const points = arrowPoints("loop", start, end);
    expect(points[0]).toEqual(start);
    expect(points.at(-1)).toEqual(end);
    expect(points).toHaveLength(11);
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    expect(Math.hypot(points[1]!.x - start.x, points[1]!.y - start.y)).toBeCloseTo((length * Math.hypot(19, 19)) / Math.hypot(139, 45));
  }
});

it("resolves the curved path at new bindings while leaving a legacy bend alone", () => {
  const a = createItem("rectangle", { x: 5, y: 90 }),
    b = createItem("ellipse", { x: 510, y: 100 });
  const curve = connect(styleArrow(createItem("arrow", a), "swoop"), a, b);
  const legacy = connect(stroke(createItem("arrow", a), [a, { x: 285, y: 44 }, b]), a, b);
  const scene = validated(JSON.parse(JSON.stringify(updateScene(createWhiteboardDocument("arrows").scene, [a, b, curve, legacy]))));
  const updated = updateScene(scene, [transform(scene.elements[1]!, { x: 70, y: 130 })]);
  const result = path(updated.elements[2]!);
  expect(result[4]).not.toEqual(path(curve)[4]);
  expect(result[4]!.x).toBeCloseTo(arrowPoints("swoop", result[0]!, result.at(-1))[4]!.x);
  expect(path(updated.elements[3]!)[1]).toEqual({ x: 285, y: 44 });
});

it("picks the rendered arc away from its control polygon", () => {
  const arrow = stroke(styleArrow(createItem("arrow", { x: 0, y: 0 }), "arc"), [
    { x: 0, y: 0 },
    { x: 100, y: 200 },
    { x: 200, y: 0 }
  ]);
  expect(hit(arrow, { x: 87.5, y: 125 }, 1)).toBe(true);
  expect(hit(arrow, { x: 100, y: 200 }, 1)).toBe(false);
});

it("keeps the dragged midpoint on the painted path and out of empty marquee space after reload", () => {
  const line = stroke(createItem("arrow", { x: 0, y: 0 }), [
    { x: 0, y: 0 },
    { x: 200, y: 0 }
  ]);
  const bent = bendLine(line, 1, { x: 0, y: 100 }, [], () => undefined);
  const scene = validated(JSON.parse(JSON.stringify(updateScene(createWhiteboardDocument("bend").scene, [bent]))));
  const loaded = scene.elements[0]!;
  expect(knots(loaded)[1]).toEqual({ x: 100, y: 100 });
  expect(hit(loaded, { x: 100, y: 100 }, 1)).toBe(true);
  expect(marqueeHit(loaded, { x: 98, y: 98, width: 4, height: 4 })).toBe(true);
  expect(marqueeHit(loaded, { x: 98, y: 160, width: 4, height: 4 })).toBe(false);
});

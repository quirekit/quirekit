import { expect, it } from "vitest";
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { createItem, transform } from "../objects";
import { bendLine } from "../connector";
import { path } from "../geometry";
import { updateScene } from "../scene";

it("projects imported fixed elbow anchors when moving targets and avoids an intervening shape", () => {
  const a = createItem("rectangle", { x: 0, y: 0 }),
    b = createItem("rectangle", { x: 700, y: 0 });
  const block = createItem("rectangle", { x: 320, y: 0 });
  const edge = {
    ...createItem("arrow", { x: 176, y: 56 }),
    elbowed: true,
    points: [
      [0, 0],
      [524, 0]
    ],
    startBinding: { elementId: a.id, fixedPoint: [1, 0.5], gap: 0, focus: 0 },
    endBinding: { elementId: b.id, fixedPoint: [0, 0.5], gap: 0, focus: 0 }
  };
  const initial = updateScene(createWhiteboardDocument("test").scene, [a, b, block, edge]);
  const scene = updateScene(initial, [transform(a, { x: 38, y: 12 })]);
  const points = path(scene.elements.at(-1)!);
  expect(points[0]).toEqual({ x: 214, y: 68 });
  expect(points.at(-1)).toEqual({ x: 700, y: 56 });
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1]!,
      q = points[i]!;
    expect(p.x === q.x || p.y === q.y).toBe(true);
    expect(Math.max(p.x, q.x) <= 320 || Math.min(p.x, q.x) >= 496 || Math.max(p.y, q.y) <= 0 || Math.min(p.y, q.y) >= 112).toBe(
      true
    );
  }
});

it("reroutes only automatic elbows when a third object crosses the connector", () => {
  const a = createItem("rectangle", { x: 0, y: 0 }),
    b = createItem("rectangle", { x: 700, y: 0 });
  const edge = {
    ...createItem("arrow", { x: 176, y: 56 }),
    elbowed: true,
    points: [
      [0, 0],
      [524, 0]
    ],
    startBinding: { elementId: a.id, fixedPoint: [1, 0.5] },
    endBinding: { elementId: b.id, fixedPoint: [0, 0.5] }
  };
  const block = createItem("rectangle", { x: 310, y: 280 });
  const initial = updateScene(createWhiteboardDocument("test").scene, [a, b, block, edge]);
  expect(path(initial.elements[3]!)).toHaveLength(2);
  const blocked = updateScene(initial, [transform(block, { x: 0, y: -280 })]);
  expect(path(blocked.elements[3]!).length).toBeGreaterThan(2);
  const free = updateScene(blocked, [block]);
  expect(path(free.elements[3]!)).toHaveLength(2);
  const elbow = bendLine(free.elements[3]!, 1, { x: 0, y: -160 }, free.elements, () => undefined);
  const manual = updateScene(free, [elbow]);
  for (const scene of [manual, updateScene(manual, [transform(b, { x: 70, y: 95 })])]) {
    const nodes = path(scene.elements[3]!);
    expect(nodes.some((point) => point.y === -104)).toBe(true);
    for (let i = 1; i < nodes.length; i++) {
      const p = nodes[i - 1]!,
        q = nodes[i]!;
      expect(p.x === q.x || p.y === q.y).toBe(true);
    }
  }
});

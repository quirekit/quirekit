import { expect, it } from "vitest";
import { createItem } from "../../plugin";
import { pigment } from "./pigment";

it("distributes a bounded spray along the entire stroke independently of pointer frequency", () => {
  const start = { x: 0, y: 0 },
    end = { x: 3000, y: 0 };
  const item = createItem("freedraw", start);
  const straight = pigment(item, "spray", [start, end], 4);
  const dense = pigment(
    item,
    "spray",
    Array.from({ length: 3001 }, (_, x) => ({ x, y: 0 })),
    4
  );
  const particles = dense.slice(1).flatMap((pass) => Array.from(pass.d.matchAll(/M([-.\d]+)/g), (match) => Number(match[1])));
  expect(particles.length).toBeLessThanOrEqual(24000);
  expect(Math.max(...particles)).toBeGreaterThan(2990);
  expect(dense.slice(1)).toEqual(straight.slice(1));
});

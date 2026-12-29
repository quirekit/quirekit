import { eraseObjects } from "../../input/eraser/objects";
import { expect, it } from "vitest";
import { inkShape } from "../../input/eraser/shape";
import { marqueeHit } from "../../input/marquee";
import { lassoHit } from "../../input/pointer/lasso";
import { applyBrush } from "../brush";
import { hit, pick } from "../geometry";
import { containsInk, inkMask } from "../mask";
import { createItem } from "../objects";

const mark = applyBrush({
  ...createItem("freedraw", { x: 0, y: 0 }),
  points: [[0, 0], [100, 0]], width: 100, height: 1,
  customData: { quirekitContour: {
    version: 1, brush: "inkWash", width: 16, w: 100, h: 1,
    xy: [0, -12, 30, -12, 75, -1, 100, -1, 100, 1, 75, 1, 30, 12, 0, 12].map(n => n * 256)
  } }
}, "inkWash", { width: 16, color: "#000" });

it("uses the same painted belly and tapered tip for picking, both selections and clipping", () => {
  for (const [x, y, visible] of [[90, 6, false], [20, 10, true]] as const) {
    const here = { x, y };
    expect(containsInk(inkShape(mark), here)).toBe(visible);
    expect(hit(mark, here, 0)).toBe(visible);
    const removed = new Set<string>();
    eraseObjects([mark], [here, here], 0.5, 2, removed);
    expect(removed.has(mark.id)).toBe(visible);
    expect(marqueeHit(mark, { x, y, width: 1, height: 0.5 })).toBe(visible);
    expect(lassoHit(mark, [here, { x: x + 1, y }, { x, y: y + 0.5 }])).toBe(visible);
  }
  expect(hit(mark, { x: 90, y: 6 }, 6)).toBe(true);
  expect(hit({ ...mark, angle: Math.PI / 2 }, { x: 40, y: -30 }, 0)).toBe(true);
  expect(hit({ ...mark, strokeWidth: 18 }, { x: 90, y: 6 }, 0)).toBe(true);
});

it("keeps scaled nib edges in the spatial index without shifting the rotation pivot", () => {
  const scaled = { ...mark, height: 5 };
  const stack = [...Array.from({ length: 512 }, () => createItem("ellipse", { x: 1000, y: 500 })), scaled];
  for (let i = 0; i < 2; i++) expect(pick(stack, { x: 20, y: 50 }, 0)).toBe(scaled);
});

it("rejects mask coordinates that overflow or escape the resized fragment", () => {
  for (const w of [Number.MIN_VALUE, 1e-20]) {
    const mask = { brush: "pen", width: 1, w, h: 2, rings: [[0, 0, w === 1e-20 ? 1e-7 : w, 0, 0, 2]] };
    expect(inkMask({ ...mark, customData: { quirekitInkMask: mask } })).toBeUndefined();
  }
});

it("never reselects the hidden centerline just outside a masked fragment", () => {
  const mask = { brush: "inkWash", width: 16, w: 100, h: 1, rings: [[0, 0, 100, 0, 100, 1, 0, 1]] };
  const clipped = { ...mark, customData: { quirekitInkMask: mask } };
  expect(marqueeHit(clipped, { x: 32, y: 3, width: 2, height: 1 })).toBe(false);
  expect(hit(clipped, { x: 32, y: 0.5 }, 0)).toBe(true);
});

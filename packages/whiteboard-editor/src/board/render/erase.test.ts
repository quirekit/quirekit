import { expect, it } from "vitest";
import { createItem, stroke } from "../model/objects";
import { paint } from "./paint";

it("shares a single preview clip per continuous run of ink without clipping a locked stroke between runs", () => {
  const ink = Array.from({ length: 500 }, (_, i) => {
    const start = { x: 10, y: i };
    return stroke(createItem("freedraw", start), [start, { x: 75, y: i }]);
  });
  const protectedMark = { ...ink[0]!, locked: true };
  let active = false,
    clips = 0;
  const stack: boolean[] = [],
    clipped: boolean[] = [];
  const context = {
    save: () => stack.push(active),
    restore: () => {
      active = stack.pop()!;
    },
    clip: () => {
      active = true;
      clips++;
    },
    stroke: () => clipped.push(active),
    translate: () => {},
    rotate: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {}
  };
  paint(context as unknown as CanvasRenderingContext2D, [...ink, protectedMark, ...ink], { inkClip: {} as Path2D });
  expect(clipped).toEqual([...ink.map(() => true), false, ...ink.map(() => true)]);
  expect(stack).toHaveLength(0);
  expect(active).toBe(false);
  expect(clips).toBe(2);
});

import { expect, it } from "vitest";
import { resolveDrawingTextWarp } from "../index";

it("interpolates a fixed parameter grid on the cubic, leaving the ordinary curve intact", () => {
  const source = { preset: "textArchDown" };
  const original = resolveDrawingTextWarp(source, 410, 91)!.paths[0]!;
  const full = resolveDrawingTextWarp(source, 410, 91, { intervals: 49 })!.paths[0]!;
  const short = resolveDrawingTextWarp(source, 410, 91, { intervals: 49, omitLast: [0] })!.paths[0]!;
  expect(short.at(1).x).toBeLessThan(409);
  expect(short.at(1)).toEqual(full.at(48 / 49));
  expect(short.at(0.5)).toEqual(full.at(24 / 49));
  expect(full.at(0)).toEqual(original.at(0));
  expect(full.at(1)).toEqual(original.at(1));
  expect(full.length).toBeCloseTo(original.length, 1);
  expect(short.length).toBe(full.length);
  expect(short.segments).toEqual(original.segments);
  let previous = -1;
  for (let n = 0; n <= 200; n++) {
    const p = full.at(n / 200);
    expect(p.x).toBeGreaterThan(previous);
    expect(Math.hypot((p.x - 205) / 205, (p.y - 45.5) / 45.5)).toBeCloseTo(1, 3);
    previous = p.x;
  }
});

it("keeps ring ends independent and skips unrelated paths, altered guides and bad sampling budgets", () => {
  const options = { intervals: 49, omitLast: [1] };
  const [top, bottom] = resolveDrawingTextWarp({ preset: "textRingOutside" }, 370, 120, options)!.paths;
  expect(top!.at(1).x).toBeCloseTo(0, 4);
  expect(bottom!.at(1).x).toBeGreaterThan(1);
  for (const source of [{ preset: "textWave1" }, { preset: "textButton", adjustments: { adj: 12000000 } }]) {
    const plain = resolveDrawingTextWarp(source, 375, 110)!;
    const sampled = resolveDrawingTextWarp(source, 375, 110, options)!;
    expect(sampled.paths.map(p => p.at(0.63))).toEqual(plain.paths.map(p => p.at(0.63)));
  }
  for (const intervals of [1, 2.2, Infinity, 10000000]) {
    const result = resolveDrawingTextWarp({ preset: "textArchUp" }, 375, 110, { intervals, omitLast: [0] });
    expect(result!.paths[0]!.at(1).x).toBeCloseTo(375, 6);
  }
});

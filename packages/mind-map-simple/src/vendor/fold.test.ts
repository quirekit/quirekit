import { expect, it } from "vitest";
import { foldLineRadius, installSimpleFoldLine } from "./fold";
import type { SimpleLayout } from "./types";

it("bounds the corner radius by the shorter segment at the rounded corner", () => {
  const list: [number, number][] = [[657, 425], [689.4, 425], [689.4, 422], [725, 422]];
  expect(foldLineRadius(list, 5)).toBeCloseTo(3);
  expect(foldLineRadius([[0, 0], [10, 0], [10, 40], [60, 40]], 5)).toBe(5);
  expect(foldLineRadius([[0, 0], [10, 0]], 5)).toBe(5);
});

it("draws with the bounded radius and restores the theme radius", () => {
  const seen: number[] = [], themeConfig = { lineRadius: 5 };
  const layout = { mindMap: { themeConfig }, createFoldLine: () => { seen.push(themeConfig.lineRadius); return "path"; } } as unknown as SimpleLayout;
  installSimpleFoldLine(layout);
  expect(layout.createFoldLine([[0, 0], [10, 0], [10, 2], [40, 2]])).toBe("path");
  expect(seen).toEqual([2]); expect(themeConfig.lineRadius).toBe(5);
});

import { expect, it } from "vitest";
import { ofdTextCodeAdvancesNaturally } from "./natural-advance";

it("advances naturally only when a code of several characters has no displacement queue", () => {
  expect(ofdTextCodeAdvancesNaturally({ text: "红色示例", x: 0, y: 5 })).toBe(true);
  expect(ofdTextCodeAdvancesNaturally({ text: "竖排", x: 0, y: 5, deltaY: [5] })).toBe(false);
  expect(ofdTextCodeAdvancesNaturally({ text: "AB", x: 0, y: 5, deltaX: [3] })).toBe(false);
  expect(ofdTextCodeAdvancesNaturally({ text: "A", x: 0, y: 5 })).toBe(false);
});

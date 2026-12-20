import { expect, it } from "vitest";
import { widestSliderText, widestText } from "./widest";

it("reserves room for the longest value in the range", () => {
  expect(widestText(["1 / 9", "120 / 120"])).toBe("120 / 120");
  expect(widestText([])).toBe("");
});

it("includes the sign, decimals, every thumb and the unit of a slider", () => {
  expect(widestSliderText({ min: 0, max: 100, step: 1, count: 1, unit: "%" })).toBe("100%");
  expect(widestSliderText({ min: -15, max: 15, step: 0.5, count: 1, unit: " px" })).toBe("-15.0 px");
  expect(widestSliderText({ min: 0, max: 100, step: 5, count: 2, unit: "" })).toBe("100 – 100");
});

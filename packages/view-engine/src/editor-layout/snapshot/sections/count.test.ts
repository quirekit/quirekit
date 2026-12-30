import { it, expect } from "vitest";
import { countSectionPages } from "./count";

it("excludes only a continuous section’s empty shared opening from its page count", () => {
  const empty = { range: { from: 7, to: 7 } }, body = { range: { from: 7, to: 10 } };
  expect(countSectionPages([empty, body, empty], true)).toBe(2);
  expect(countSectionPages([empty, body], false)).toBe(2);
  expect(countSectionPages([empty], true)).toBe(1);
  expect(countSectionPages([body, empty], true)).toBe(2);
});

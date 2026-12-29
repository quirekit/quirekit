import { expect, it } from "vitest";
import { elapsedTime, tokenAmount } from "./amounts";

it("writes token counts in K and M", () => {
  expect([950, 41_230, 367_616, 999_900, 1_048_576].map(count => tokenAmount(count))).toEqual(["950", "41K", "368K", "1M", "1M"]);
});

it("omits times under a second and writes longer ones in minutes", () => {
  expect([400, 42_900, 60_000, 80_000].map(ms => elapsedTime(ms, "zh-CN"))).toEqual(["", "42 秒", "1 分钟", "1 分 20 秒"]);
  expect([42_900, 60_000, 80_000].map(ms => elapsedTime(ms, "en"))).toEqual(["42s", "1m", "1m 20s"]);
});

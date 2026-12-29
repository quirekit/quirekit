import { expect, it } from "vitest";
import { quireAiCompactionBoundary } from "./context";

it.each([
  ["large window", { window: 1_000_000, maxOutput: 32_768, usable: 400_000 }, 367_232],
  ["priced tier", { window: 1_000_000, maxOutput: 32_768, usable: 256_000 }, 223_232],
  ["very large output", { window: 1_000_000, maxOutput: 384_000, usable: 400_000 }, 367_232],
  ["model limit", { window: 1_000_000, maxOutput: 32_768 }, 983_616],
  ["small window", { window: 128_000, maxOutput: 32_768, usable: 400_000 }, 111_616],
  ["usable part too small", { window: 128_000, maxOutput: 32_768, usable: 40_000 }, 111_616],
  ["usable part near the window", { window: 410_000, maxOutput: 1_024, usable: 400_000 }, 393_616]
])("places the boundary for a %s", (_name, capacity, compactAt) => {
  expect(quireAiCompactionBoundary(capacity).compactAt).toBe(compactAt);
});

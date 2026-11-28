import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import * as digest from "../../resources/digest";
import { subsetOFDFont } from "../font-subset";
import { inspectOFDFont } from "./read";

it("distinguishes a renumbered subset and hashes each immutable font only once", async () => {
  const full = new Uint8Array(readFileSync(new URL("../../../node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf", import.meta.url)));
  const subset = await subsetOFDFont(full, { codePoints: ["A".codePointAt(0)!] });
  const hash = vi.spyOn(digest, "digestOFDBytes");
  try {
    const first = inspectOFDFont(full, "A"), second = inspectOFDFont(subset, "A");
    expect(second.digest).not.toBe(first.digest);
    expect(second.glyphCount).toBeLessThan(first.glyphCount);
    expect(second.glyphs[0]).not.toBe(first.glyphs[0]);
    expect(hash).toHaveBeenCalledTimes(2);
    for (const text of ["AB", "paragraph", "1234567890"]) inspectOFDFont(full, text);
    expect(hash).toHaveBeenCalledTimes(2);
    expect(inspectOFDFont(full.slice(), "A")).toEqual(first);
    expect(hash).toHaveBeenCalledTimes(3);
  } finally { hash.mockRestore(); }
});

it("refuses invalid bytes instead of inventing a font identity", () => {
  expect(() => inspectOFDFont(Uint8Array.of(0, 1, 2), "A")).toThrow();
});

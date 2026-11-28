import { describe, expect, it, vi } from "vitest";
import { digestWordStyleRegistry } from "./registry-digest";

/** @param size - Number of styles. @returns A registry-shaped object with distinct style content. */
function registry(size: number): object {
  return { version: 1, styles: Object.fromEntries(Array.from({ length: size }, (_, index) =>
    [`s${index}`, { id: `s${index}`, name: `Style ${index}`, run: { fontSize: 10 + (index % 7) } }])) };
}

describe("style registry digests", () => {
  it("are equal for equal content in different objects and short regardless of registry size", () => {
    const large = registry(20_000);
    const digest = digestWordStyleRegistry(large);
    expect(digestWordStyleRegistry(structuredClone(large))).toBe(digest);
    expect(digest.length).toBeLessThan(40);
    expect(digestWordStyleRegistry(undefined)).toBe("none");
  });

  it("differ when any style value changes", () => {
    const base = registry(50) as { styles: Record<string, { run: { fontSize: number } }> };
    const changed = structuredClone(base);
    changed.styles.s49!.run.fontSize += 1;
    expect(digestWordStyleRegistry(changed)).not.toBe(digestWordStyleRegistry(base));
    expect(new Set(Array.from({ length: 500 }, (_, size) => digestWordStyleRegistry(registry(size)))).size).toBe(500);
  });

  it("serializes each registry object once", () => {
    const value = registry(10);
    const stringify = vi.spyOn(JSON, "stringify");
    digestWordStyleRegistry(value);
    digestWordStyleRegistry(value);
    expect(stringify).toHaveBeenCalledTimes(1);
    stringify.mockRestore();
  });
});
